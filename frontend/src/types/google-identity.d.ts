export interface GoogleCredentialResponse {
  credential?: string;
}

declare global {
  interface Window {
    google?: {
      accounts: {
        id: {
          initialize: (options: {
            client_id: string;
            callback: (response: GoogleCredentialResponse) => void;
          }) => void;
          renderButton: (
            element: HTMLElement,
            options: {
              theme: 'outline';
              size: 'large';
              shape: 'rectangular';
              text: 'continue_with';
              logo_alignment: 'left';
              width: number;
            },
          ) => void;
        };
      };
    };
  }
}
