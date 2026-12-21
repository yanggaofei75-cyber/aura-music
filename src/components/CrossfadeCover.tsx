import React, { useEffect, useState } from 'react';
import { Disc3 } from 'lucide-react';

interface CrossfadeCoverProps {
  src?: string;
  alt?: string;
  className?: string;
  iconClassName?: string;
}

// 专辑封面平滑交叉淡入组件：切歌时旧图淡出、新图渐显，避免生硬闪烁
export const CrossfadeCover: React.FC<CrossfadeCoverProps> = ({
  src,
  alt = '',
  className = '',
  iconClassName = 'w-6 h-6 text-white/30',
}) => {
  const [shownSrc, setShownSrc] = useState<string | undefined>(src);
  const [incomingSrc, setIncomingSrc] = useState<string | undefined>(undefined);
  const [incomingReady, setIncomingReady] = useState(false);

  useEffect(() => {
    if (src === shownSrc) {
      setIncomingSrc(undefined);
      setIncomingReady(false);
      return;
    }
    if (!src) {
      setShownSrc(undefined);
      setIncomingSrc(undefined);
      setIncomingReady(false);
      return;
    }
    setIncomingSrc(src);
    setIncomingReady(false);
  }, [src, shownSrc]);

  const handleIncomingLoad = () => {
    setIncomingReady(true);
    const target = incomingSrc;
    window.setTimeout(() => {
      setShownSrc(target);
      setIncomingSrc(undefined);
      setIncomingReady(false);
    }, 340);
  };

  return (
    <div className={`relative overflow-hidden bg-white/[0.04] flex items-center justify-center ${className}`}>
      {!shownSrc && !incomingSrc && <Disc3 className={iconClassName} strokeWidth={1.5} />}
      {shownSrc && (
        <img
          src={shownSrc}
          alt={alt}
          className="absolute inset-0 w-full h-full object-cover transition-opacity duration-300"
        />
      )}
      {incomingSrc && (
        <img
          src={incomingSrc}
          alt={alt}
          onLoad={handleIncomingLoad}
          onError={() => {
            setIncomingSrc(undefined);
            setIncomingReady(false);
          }}
          className={`absolute inset-0 w-full h-full object-cover transition-opacity duration-300 ${
            incomingReady ? 'opacity-100' : 'opacity-0'
          }`}
        />
      )}
    </div>
  );
};
