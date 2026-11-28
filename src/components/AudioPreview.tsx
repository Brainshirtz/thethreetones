import { useEffect, useRef, useState } from "react";
import { Volume2, VolumeX } from "lucide-react";
import { Slider } from "@/components/ui/slider";

export function AudioPreview({ src, title }: { src: string; title: string }) {
  const audioRef = useRef<HTMLAudioElement>(null);
  const [volume, setVolume] = useState(25);
  const [canSetVolume, setCanSetVolume] = useState(true);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;
    audio.volume = 0.25;
    setCanSetVolume(audio.volume === 0.25);
  }, []);

  function changeVolume(values: number[]) {
    const next = values[0];
    const audio = audioRef.current;
    if (next === undefined || !audio) return;
    audio.volume = next / 100;
    setVolume(Math.round(audio.volume * 100));
    setCanSetVolume(Math.abs(audio.volume - next / 100) < 0.001);
  }

  return (
    <div className="mt-3 w-full max-w-sm space-y-2">
      <audio
        ref={audioRef}
        aria-label={`Fragment van ${title}`}
        controls
        preload="none"
        src={src}
        className="h-8 w-full"
        onVolumeChange={() => {
          const audio = audioRef.current;
          if (audio) setVolume(Math.round(audio.volume * 100));
        }}
      />
      {canSetVolume ? (
        <div className="flex h-8 items-center gap-3 text-muted-foreground">
          {volume === 0 ? <VolumeX aria-hidden="true" className="h-4 w-4 shrink-0" /> : <Volume2 aria-hidden="true" className="h-4 w-4 shrink-0" />}
          <Slider min={0} max={100} step={1} value={[volume]} onValueChange={changeVolume} aria-label={`Volume van ${title}`} />
          <span className="w-10 shrink-0 text-right text-xs tabular-nums">{volume}%</span>
        </div>
      ) : (
        <p className="text-xs text-muted-foreground">Het volume wordt op dit apparaat geregeld met de volumeknoppen.</p>
      )}
    </div>
  );
}