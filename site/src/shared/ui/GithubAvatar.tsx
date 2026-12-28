import { useState } from "react";

interface AvatarProps {
  owner: string;
  size: number;
  className: string;
  eager?: boolean;
}

/* GitHub 头像(原生 lazy + 骨架屏占位):加载失败退化为首字母色块,不出现破图。 */
export function GithubAvatar({ owner, size, className, eager = false }: AvatarProps) {
  const [failed, setFailed] = useState(false);
  if (failed) {
    let h = 0;
    for (let i = 0; i < owner.length; i++) h = (h * 31 + owner.charCodeAt(i)) % 360;
    return (
      <span
        className={`avatar-fallback ${className}`}
        style={{
          width: size,
          height: size,
          background: `hsl(${h} 35% 32%)`,
          fontSize: size * 0.42,
          lineHeight: `${size}px`,
        }}
        aria-hidden="true"
      >
        {owner.slice(0, 1).toUpperCase()}
      </span>
    );
  }
  return (
    <img
      alt=""
      className={className}
      src={`https://avatars.githubusercontent.com/${owner}?s=${size}&v=4`}
      width={size}
      height={size}
      loading={eager ? "eager" : "lazy"}
      decoding={eager ? "sync" : "async"}
      onError={() => setFailed(true)}
    />
  );
}
