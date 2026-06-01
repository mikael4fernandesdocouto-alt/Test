import { useEffect, useRef } from "react";
import { Card } from "@/components/ui/card";
import { Volume2 } from "lucide-react";
import { ScriptLine } from "@/lib/script";

interface SoundEffectsProps {
  currentLine: ScriptLine | undefined;
  pauseForAudio?: () => void;
  resumeAfterAudio?: (delayMs?: number) => void;
  triggerOnSilence?: boolean;
}

const soundEffects: Record<string, string> = {
  suspense: "https://upload.wikimedia.org/wikipedia/commons/3/3a/Suspense_Orchestra_Swell.wav",
  vento: "https://upload.wikimedia.org/wikipedia/commons/b/bc/Wind_Blowing.wav",
  sanfona: "https://upload.wikimedia.org/wikipedia/commons/4/4e/Accordion_Chord.wav",
  risos: "https://upload.wikimedia.org/wikipedia/commons/0/03/Laughter.wav",
  divino: "https://upload.wikimedia.org/wikipedia/commons/a/a7/Angelic_Choir.wav",
  nordestina: "https://upload.wikimedia.org/wikipedia/commons/5/5b/Brazilian_Forro_Beat.wav"
};

const effectDurations: Record<string, number> = {
  suspense: 4000,
  vento: 3000,
  sanfona: 3500,
  risos: 3000,
  divino: 2500,
  nordestina: 4000
};

export default function SoundEffects({
  currentLine,
  pauseForAudio,
  resumeAfterAudio,
  triggerOnSilence = false
}: SoundEffectsProps) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const lastSoundRef = useRef<string | null>(null);
  const lastLineIdRef = useRef<string | null>(null);

  const playSound = (effectName: string) => {
    if (!audioRef.current || !soundEffects[effectName]) return;

    pauseForAudio?.();

    const audio = audioRef.current;
    audio.src = soundEffects[effectName];

    const duration = effectDurations[effectName] ?? 3000;
    let resumed = false;

    const resumeOnce = () => {
      if (resumed) return;
      resumed = true;
      resumeAfterAudio?.(300);
    };

    const handleEnded = () => {
      audio.removeEventListener("ended", handleEnded);
      resumeOnce();
    };

    audio.addEventListener("ended", handleEnded);

    audio.play().catch(() => {
      audio.removeEventListener("ended", handleEnded);
      resumeOnce();
    });

    setTimeout(() => {
      audio.removeEventListener("ended", handleEnded);
      resumeOnce();
    }, duration + 500);
  };

  useEffect(() => {
    if (!currentLine?.soundEffect) {
      lastSoundRef.current = null;
      return;
    }

    if (triggerOnSilence) return;

    if (currentLine.soundEffect !== lastSoundRef.current || currentLine.id !== lastLineIdRef.current) {
      playSound(currentLine.soundEffect);
      lastSoundRef.current = currentLine.soundEffect;
      lastLineIdRef.current = currentLine.id;
    }
  }, [currentLine?.id, currentLine?.soundEffect, triggerOnSilence]);

  useEffect(() => {
    if (!triggerOnSilence || !currentLine?.soundEffect) return;

    playSound(currentLine.soundEffect);
    lastSoundRef.current = currentLine.soundEffect;
    lastLineIdRef.current = currentLine.id;
  }, [triggerOnSilence]);

  return (
    <Card className="p-6" style={{ background: "#1A1A1A", border: "2px solid #C85A17" }}>
      <h3 className="text-lg font-bold mb-4 flex items-center gap-2" style={{ color: "#F5E6D3" }}>
        <Volume2 className="h-5 w-5" />
        Efeitos Sonoros
      </h3>

      <div style={{ color: "#E8D4B8" }} className="text-sm">
        {currentLine?.soundEffect ? (
          <p>
            🔊 Efeito Atual:{" "}
            <span style={{ color: "#C85A17", fontWeight: "bold" }}>{currentLine.soundEffect}</span>
          </p>
        ) : (
          <p>Nenhum efeito sonoro programado para esta fala</p>
        )}
      </div>

      <audio ref={audioRef} />

      <div className="mt-4 text-xs" style={{ color: "#E8D4B8", opacity: 0.7 }}>
        <p>Efeitos disponíveis no sistema:</p>
        <div className="flex flex-wrap gap-2 mt-2">
          {Object.keys(soundEffects).map(effect => (
            <span key={effect} className="px-2 py-1 rounded bg-black/30 border border-white/10">
              • {effect}
            </span>
          ))}
        </div>
      </div>
    </Card>
  );
}

export { soundEffects, effectDurations };
