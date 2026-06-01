import { useEffect, useRef, useState, useCallback } from "react";

interface UseSpeechRecognitionOptions {
  language?: string;
  continuous?: boolean;
  interimResults?: boolean;
  onResult?: (transcript: string, isFinal: boolean) => void;
  onError?: (error: string) => void;
  onStatusChange?: (status: "idle" | "listening" | "error") => void;
}

export function useSpeechRecognition(options: UseSpeechRecognitionOptions = {}) {
  const {
    language = "pt-BR",
    continuous = true,
    interimResults = true,
    onResult,
    onError,
    onStatusChange
  } = options;

  const recognitionRef = useRef<any>(null);
  const [isListening, setIsListening] = useState(false);
  const [isSupported, setIsSupported] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const isStoppingRef = useRef(false);
  const hasNetworkErrorRef = useRef(false);
  const pausedForAudioRef = useRef(false);
  const isListeningRef = useRef(false);

  const onResultRef = useRef(onResult);
  const onErrorRef = useRef(onError);
  const onStatusChangeRef = useRef(onStatusChange);

  useEffect(() => {
    onResultRef.current = onResult;
    onErrorRef.current = onError;
    onStatusChangeRef.current = onStatusChange;
  }, [onResult, onError, onStatusChange]);

  useEffect(() => {
    isListeningRef.current = isListening;
  }, [isListening]);

  useEffect(() => {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

    if (!SpeechRecognition) {
      setIsSupported(false);
      setError("Seu navegador não suporta reconhecimento de voz. Use Chrome, Edge ou Safari.");
      onStatusChangeRef.current?.("error");
      return;
    }

    setIsSupported(true);

    try {
      recognitionRef.current = new SpeechRecognition();
      recognitionRef.current.continuous = continuous;
      recognitionRef.current.interimResults = interimResults;
      recognitionRef.current.lang = language;

      recognitionRef.current.onstart = () => {
        hasNetworkErrorRef.current = false;
        setError(null);
        onStatusChangeRef.current?.("listening");
      };

      recognitionRef.current.onresult = (event: any) => {
        let interimTranscript = "";
        let finalTranscript = "";

        for (let i = event.resultIndex; i < event.results.length; i++) {
          const transcript = event.results[i][0].transcript;

          if (event.results[i].isFinal) {
            finalTranscript += transcript + " ";
          } else {
            interimTranscript += transcript;
          }
        }

        const currentTranscript = (finalTranscript || interimTranscript).trim();

        if (currentTranscript) {
          onResultRef.current?.(currentTranscript, !!finalTranscript);
        }
      };

      recognitionRef.current.onend = () => {
        if (
          isListeningRef.current &&
          !isStoppingRef.current &&
          !hasNetworkErrorRef.current &&
          !pausedForAudioRef.current
        ) {
          setTimeout(() => {
            if (
              recognitionRef.current &&
              isListeningRef.current &&
              !isStoppingRef.current &&
              !pausedForAudioRef.current
            ) {
              try {
                recognitionRef.current.start();
              } catch {
                // Reconhecimento já está ativo
              }
            }
          }, 500);
        }
      };

      recognitionRef.current.onerror = (event: any) => {
        if (event.error === "aborted" || event.error === "no-speech") {
          return;
        }

        if (isStoppingRef.current || pausedForAudioRef.current) {
          return;
        }

        if (event.error === "network") {
          hasNetworkErrorRef.current = true;

          if (recognitionRef.current) {
            try {
              recognitionRef.current.abort();
            } catch {
              // Ignorar erros ao abortar
            }
          }

          setIsListening(false);
          onStatusChangeRef.current?.("idle");
          setError("Reconhecimento de voz indisponível. Verifique sua conexão com a internet.");
          onErrorRef.current?.("Reconhecimento de voz indisponível");
          return;
        }

        let errorMessage = "Erro desconhecido";

        switch (event.error) {
          case "audio-capture":
            errorMessage = "Microfone não encontrado ou não permitido. Verifique as permissões.";
            break;
          case "not-allowed":
            errorMessage = "Permissão de microfone negada. Verifique as configurações do navegador.";
            break;
          case "service-not-allowed":
            errorMessage = "Serviço de reconhecimento não disponível.";
            break;
          default:
            errorMessage = `Erro: ${event.error}`;
        }

        setError(errorMessage);
        onErrorRef.current?.(errorMessage);
        onStatusChangeRef.current?.("error");
        setIsListening(false);
      };
    } catch (err) {
      console.error("Erro ao inicializar Speech Recognition:", err);
      setIsSupported(false);
      setError("Erro ao inicializar reconhecimento de voz");
      onStatusChangeRef.current?.("error");
    }

    return () => {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.abort();
        } catch {
          // Ignorar erros ao abortar
        }
      }
    };
  }, [continuous, interimResults, language]);

  const start = useCallback(async () => {
    if (!isSupported || !recognitionRef.current) {
      setError("Reconhecimento de voz não suportado");
      onStatusChangeRef.current?.("error");
      return;
    }

    try {
      isStoppingRef.current = false;
      hasNetworkErrorRef.current = false;
      pausedForAudioRef.current = false;

      await navigator.mediaDevices.getUserMedia({ audio: true });

      setIsListening(true);
      setError(null);

      try {
        recognitionRef.current.start();
      } catch (err: any) {
        if (!err.message?.includes("already started")) {
          throw err;
        }
      }
    } catch (err: any) {
      if (err.name === "NotAllowedError") {
        setError("Permissão de microfone negada. Clique no ícone de câmera na barra de endereço para permitir.");
      } else if (err.name === "NotFoundError") {
        setError("Nenhum microfone encontrado no seu dispositivo.");
      } else {
        setError("Erro ao acessar o microfone");
      }

      setIsListening(false);
      onStatusChangeRef.current?.("error");
    }
  }, [isSupported]);

  const stop = useCallback(() => {
    isStoppingRef.current = true;
    pausedForAudioRef.current = false;

    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch {
        // Ignorar erros ao parar
      }
    }

    setIsListening(false);
    onStatusChangeRef.current?.("idle");

    setTimeout(() => {
      isStoppingRef.current = false;
    }, 500);
  }, []);

  const abort = useCallback(() => {
    isStoppingRef.current = true;
    pausedForAudioRef.current = false;

    if (recognitionRef.current) {
      try {
        recognitionRef.current.abort();
      } catch {
        // Ignorar erros ao abortar
      }
    }

    setIsListening(false);
    onStatusChangeRef.current?.("idle");

    setTimeout(() => {
      isStoppingRef.current = false;
    }, 500);
  }, []);

  const pauseForAudio = useCallback(() => {
    if (!isListeningRef.current || pausedForAudioRef.current) return;
    pausedForAudioRef.current = true;

    if (recognitionRef.current) {
      try {
        recognitionRef.current.abort();
      } catch {
        // Ignorar erros ao pausar
      }
    }
  }, []);

  const resumeAfterAudio = useCallback((delayMs = 500) => {
    setTimeout(() => {
      pausedForAudioRef.current = false;

      if (!isListeningRef.current || !recognitionRef.current) return;

      try {
        recognitionRef.current.start();
      } catch {
        // Reconhecimento já está ativo
      }
    }, delayMs);
  }, []);

  return {
    isListening,
    isSupported,
    error,
    start,
    stop,
    abort,
    pauseForAudio,
    resumeAfterAudio
  };
}
