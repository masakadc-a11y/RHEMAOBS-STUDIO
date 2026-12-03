import { ObsSceneItemInfo } from '../types/studio';

// Native browser OBS Studio WebSocket v5 client (no external package required)

async function sha256Base64(input: string): Promise<string> {
  const data = new TextEncoder().encode(input);
  const hashBuffer = await crypto.subtle.digest('SHA-256', data);
  const bytes = new Uint8Array(hashBuffer);
  let binary = '';
  for (let i = 0; i < bytes.byteLength; i++) {
    binary += String.fromCharCode(bytes[i]);
  }
  return btoa(binary);
}

async function computeObsAuth(password: string, salt: string, challenge: string): Promise<string> {
  const base64Secret = await sha256Base64(password + salt);
  return sha256Base64(base64Secret + challenge);
}

export interface ObsCallbacks {
  onStatus: (status: 'connecting' | 'connected' | 'disconnected' | 'error', errorMessage?: string) => void;
  onIdentified: (info: {
    obsWebSocketVersion?: string;
    scenes: string[];
    sceneItems: ObsSceneItemInfo[];
    currentProgramScene?: string;
    currentPreviewScene?: string;
    isStreaming: boolean;
    isRecording: boolean;
    isVirtualCamActive: boolean;
    isReplayBufferActive: boolean;
  }) => void;
  onSceneChanged: (sceneName: string, sceneItems: ObsSceneItemInfo[]) => void;
  onSceneItemsUpdated: (sceneItems: ObsSceneItemInfo[]) => void;
  onStreamStateChanged: (active: boolean) => void;
  onRecordStateChanged: (active: boolean) => void;
  onVirtualCamStateChanged: (active: boolean) => void;
  onReplayBufferStateChanged: (active: boolean) => void;
}

interface PendingRequest {
  resolve: (data: Record<string, unknown>) => void;
  reject: (err: Error) => void;
}

export class ObsBridgeClient {
  private ws: WebSocket | null = null;
  private pending = new Map<string, PendingRequest>();
  private requestCounter = 0;
  private callbacks: ObsCallbacks;
  private activeSceneName = '';

  constructor(callbacks: ObsCallbacks) {
    this.callbacks = callbacks;
  }

  connect(url: string, password = '') {
    this.disconnect();
    this.callbacks.onStatus('connecting');

    try {
      const socket = new WebSocket(url);
      this.ws = socket;

      socket.onerror = () => {
        this.callbacks.onStatus(
          'error',
          'Could not reach OBS WebSocket. Verify OBS Studio is running with WebSocket Server enabled on port 4455.'
        );
      };

      socket.onclose = (event) => {
        this.ws = null;
        this.pending.forEach((p) => p.reject(new Error('OBS connection closed')));
        this.pending.clear();
        if (event.code !== 1000 && event.reason) {
          this.callbacks.onStatus('error', event.reason);
        } else {
          this.callbacks.onStatus('disconnected');
        }
      };

      socket.onmessage = async (event) => {
        try {
          const msg = JSON.parse(String(event.data));
          const op = msg.op as number;
          const d = (msg.d ?? {}) as Record<string, unknown>;

          if (op === 0) {
            const auth = d.authentication as { challenge: string; salt: string } | undefined;
            const identifyPayload: Record<string, unknown> = {
              rpcVersion: 1,
              eventSubscriptions: 1 | 4 | 64 | 128, // General + Scenes + Outputs + SceneItems
            };
            if (auth) {
              if (!password) {
                this.callbacks.onStatus('error', 'OBS WebSocket requires a password.');
                socket.close(1000);
                return;
              }
              identifyPayload.authentication = await computeObsAuth(
                password,
                auth.salt,
                auth.challenge
              );
            }
            socket.send(JSON.stringify({ op: 1, d: identifyPayload }));
          } else if (op === 2) {
            this.callbacks.onStatus('connected');
            await this.syncInitialState(d.negotiatedRpcVersion as string | undefined);
          } else if (op === 7) {
            const requestId = d.requestId as string;
            const status = d.requestStatus as { result: boolean; comment?: string };
            const pending = this.pending.get(requestId);
            if (pending) {
              this.pending.delete(requestId);
              if (status?.result) {
                pending.resolve((d.responseData ?? {}) as Record<string, unknown>);
              } else {
                pending.reject(new Error(status?.comment ?? 'OBS request failed'));
              }
            }
          } else if (op === 5) {
            const eventType = d.eventType as string;
            const eventData = (d.eventData ?? {}) as Record<string, unknown>;
            if (eventType === 'CurrentProgramSceneChanged' && typeof eventData.sceneName === 'string') {
              this.activeSceneName = eventData.sceneName;
              const items = await this.fetchSceneItems(eventData.sceneName);
              this.callbacks.onSceneChanged(eventData.sceneName, items);
            } else if (
              (eventType === 'SceneItemEnableStateChanged' ||
                eventType === 'SceneItemCreated' ||
                eventType === 'SceneItemRemoved') &&
              this.activeSceneName
            ) {
              const items = await this.fetchSceneItems(this.activeSceneName);
              this.callbacks.onSceneItemsUpdated(items);
            } else if (eventType === 'StreamStateChanged' && typeof eventData.outputActive === 'boolean') {
              this.callbacks.onStreamStateChanged(eventData.outputActive);
            } else if (eventType === 'RecordStateChanged' && typeof eventData.outputActive === 'boolean') {
              this.callbacks.onRecordStateChanged(eventData.outputActive);
            } else if (eventType === 'VirtualcamStateChanged' && typeof eventData.outputActive === 'boolean') {
              this.callbacks.onVirtualCamStateChanged(eventData.outputActive);
            } else if (eventType === 'ReplayBufferStateChanged' && typeof eventData.outputActive === 'boolean') {
              this.callbacks.onReplayBufferStateChanged(eventData.outputActive);
            }
          }
        } catch (err) {
          console.error('OBS message parse error:', err);
        }
      };
    } catch (err) {
      this.callbacks.onStatus(
        'error',
        err instanceof Error ? err.message : 'Invalid WebSocket URL'
      );
    }
  }

  disconnect() {
    if (this.ws) {
      this.ws.close(1000, 'Client disconnected');
      this.ws = null;
    }
  }

  private call(requestType: string, requestData?: Record<string, unknown>): Promise<Record<string, unknown>> {
    if (!this.ws || this.ws.readyState !== WebSocket.OPEN) {
      return Promise.reject(new Error('Not connected to OBS'));
    }
    const requestId = `req-${++this.requestCounter}`;
    return new Promise((resolve, reject) => {
      this.pending.set(requestId, { resolve, reject });
      this.ws?.send(
        JSON.stringify({
          op: 6,
          d: {
            requestType,
            requestId,
            ...(requestData ? { requestData } : {}),
          },
        })
      );
    });
  }

  private async fetchSceneItems(sceneName: string): Promise<ObsSceneItemInfo[]> {
    try {
      const res = await this.call('GetSceneItemList', { sceneName });
      const raw = (res.sceneItems as Array<Record<string, unknown>>) ?? [];
      return raw
        .map((item) => ({
          sceneItemId: Number(item.sceneItemId),
          sourceName: String(item.sourceName ?? ''),
          inputKind: item.inputKind ? String(item.inputKind) : undefined,
          sceneItemEnabled: Boolean(item.sceneItemEnabled),
        }))
        .reverse();
    } catch {
      return [];
    }
  }

  private async syncInitialState(version?: string) {
    try {
      const [sceneListRes, streamRes, recordRes, vcamRes, replayRes] = await Promise.all([
        this.call('GetSceneList'),
        this.call('GetStreamStatus').catch(() => ({ outputActive: false })),
        this.call('GetRecordStatus').catch(() => ({ outputActive: false })),
        this.call('GetVirtualCamStatus').catch(() => ({ outputActive: false })),
        this.call('GetReplayBufferStatus').catch(() => ({ outputActive: false })),
      ]);

      const rawScenes = (sceneListRes.scenes as Array<{ sceneName: string }>) ?? [];
      const scenes = rawScenes.map((s) => s.sceneName).reverse();
      const currentScene = sceneListRes.currentProgramSceneName as string | undefined;
      this.activeSceneName = currentScene ?? '';
      const sceneItems = currentScene ? await this.fetchSceneItems(currentScene) : [];

      this.callbacks.onIdentified({
        obsWebSocketVersion: version ? `RPC v${version}` : 'OBS v5',
        scenes,
        sceneItems,
        currentProgramScene: currentScene,
        currentPreviewScene: sceneListRes.currentPreviewSceneName as string | undefined,
        isStreaming: Boolean(streamRes.outputActive),
        isRecording: Boolean(recordRes.outputActive),
        isVirtualCamActive: Boolean(vcamRes.outputActive),
        isReplayBufferActive: Boolean(replayRes.outputActive),
      });
    } catch (err) {
      this.callbacks.onStatus('error', err instanceof Error ? err.message : 'Failed to sync OBS scenes');
    }
  }

  async setProgramScene(sceneName: string) {
    await this.call('SetCurrentProgramScene', { sceneName });
  }

  async setSceneItemEnabled(sceneName: string, sceneItemId: number, sceneItemEnabled: boolean) {
    await this.call('SetSceneItemEnabled', { sceneName, sceneItemId, sceneItemEnabled });
  }

  async createInput(
    sceneName: string,
    inputName: string,
    inputKind: string,
    inputSettings: Record<string, unknown>
  ) {
    await this.call('CreateInput', {
      sceneName,
      inputName,
      inputKind,
      inputSettings,
      sceneItemEnabled: true,
    });
    const items = await this.fetchSceneItems(sceneName);
    this.callbacks.onSceneItemsUpdated(items);
  }

  async setVideoSettings(params: {
    baseWidth: number;
    baseHeight: number;
    outputWidth: number;
    outputHeight: number;
    fpsNumerator: number;
    fpsDenominator: number;
  }) {
    await this.call('SetVideoSettings', params);
  }

  async setStreamServiceSettings(server: string, key: string) {
    await this.call('SetStreamServiceSettings', {
      streamServiceType: 'rtmp_custom',
      streamServiceSettings: { server, key },
    });
  }

  async setTransition(transitionName: string, transitionDuration: number) {
    await this.call('SetCurrentSceneTransition', { transitionName }).catch(() => {});
    await this.call('SetCurrentSceneTransitionDuration', { transitionDuration }).catch(() => {});
  }

  async toggleStream() {
    await this.call('ToggleStream');
  }

  async toggleRecord() {
    await this.call('ToggleRecord');
  }

  async toggleVirtualCam() {
    await this.call('ToggleVirtualCam');
  }

  async toggleReplayBuffer() {
    await this.call('ToggleReplayBuffer');
  }

  async saveReplayBuffer() {
    await this.call('SaveReplayBuffer');
  }
}
