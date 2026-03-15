export {};

declare global {
  interface JitsiEventPayload {
    [key: string]: unknown;
  }

  interface JitsiParticipantInfo {
    participantId?: string;
    id?: string;
    displayName?: string;
    [key: string]: unknown;
  }

  interface JitsiMeetExternalAPIInstance {
    addListener(event: string, listener: (payload: JitsiEventPayload) => void): void;
    removeListener(event: string, listener: (payload: JitsiEventPayload) => void): void;
    executeCommand(command: string, ...args: unknown[]): void;
    dispose(): void;
    getNumberOfParticipants?(): Promise<number> | number;
    getParticipantsInfo?(): Promise<JitsiParticipantInfo[]> | JitsiParticipantInfo[];
  }

  interface JitsiMeetExternalAPIConstructor {
    new (
      domain: string,
      options: {
        roomName: string;
        parentNode: HTMLElement;
        width?: string | number;
        height?: string | number;
        configOverwrite?: Record<string, unknown>;
        interfaceConfigOverwrite?: Record<string, unknown>;
        userInfo?: {
          displayName?: string;
        };
      },
    ): JitsiMeetExternalAPIInstance;
  }

  interface Window {
    JitsiMeetExternalAPI?: JitsiMeetExternalAPIConstructor;
  }
}
