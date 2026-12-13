import { useState } from "react";

const SIZE_CLASSES = {
  xs: "size-6 text-[10px]",
  sm: "size-8 text-[11px]",
  md: "size-9 text-xs",
  lg: "size-12 text-sm",
  xl: "size-20 text-xl",
};

const getInitials = (name = "") =>
  name
    .split(" ")
    .filter(Boolean)
    .slice(0, 2)
    .map((part) => part[0].toUpperCase())
    .join("");

function UserAvatar({
  user,
  name,
  avatarUrl,
  size = "md",
  className = "",
}) {
  const resolvedName = user?.name ?? name ?? "";
  const resolvedUrl = user?.avatarUrl ?? avatarUrl ?? "";
  const [failedUrl, setFailedUrl] = useState("");

  const sizeClass = SIZE_CLASSES[size] || SIZE_CLASSES.md;
  const showImage = Boolean(resolvedUrl) && failedUrl !== resolvedUrl;

  if (showImage) {
    return (
      <img
        src={resolvedUrl}
        alt={resolvedName ? `${resolvedName}'s avatar` : "User avatar"}
        onError={() => setFailedUrl(resolvedUrl)}
        className={`shrink-0 rounded-full border border-[#d5dbd1] object-cover ${sizeClass} ${className}`}
      />
    );
  }

  return (
    <span
      aria-label={resolvedName || "User avatar"}
      className={`inline-grid shrink-0 place-items-center rounded-full bg-[#d2ded3] font-bold text-[#3a5241] ${sizeClass} ${className}`}
    >
      {getInitials(resolvedName) || "U"}
    </span>
  );
}

export default UserAvatar;
