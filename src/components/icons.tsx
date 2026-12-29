import type { SVGProps } from "react";

type IconProps = SVGProps<SVGSVGElement>;

function Glyph(props: IconProps) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.7"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      {...props}
    />
  );
}

export function Mark(props: IconProps) {
  return (
    <Glyph {...props}>
      <rect x="3" y="5.5" width="18" height="14" rx="1.6" />
      <path d="M3 9.2h18" />
      <circle cx="7.2" cy="7.35" r="0.7" fill="currentColor" stroke="none" />
      <circle cx="12" cy="7.35" r="0.7" fill="currentColor" stroke="none" />
      <circle cx="16.8" cy="7.35" r="0.7" fill="currentColor" stroke="none" />
      <path d="M9.2 17.2 15.4 11l1.5 1.6-4.6 6.2z" fill="currentColor" stroke="none" />
    </Glyph>
  );
}

export function IconMove(props: IconProps) {
  return (
    <Glyph {...props}>
      <path d="M12 3.5v17" />
      <path d="M4.5 12h15" />
      <path d="m12 3.5 2.2 2.2M12 3.5 9.8 5.7M12 20.5l2.2-2.2M12 20.5 9.8 18.3" />
      <path d="m4.5 12 2.2-2.2M4.5 12l2.2 2.2M19.5 12l-2.2-2.2M19.5 12l-2.2 2.2" />
    </Glyph>
  );
}

export function IconLasso(props: IconProps) {
  return (
    <Glyph {...props}>
      <path d="M8 6.2c-2.8 1.6-4 4.2-3 7.1 1.1 3.2 4.6 5 8 4.2 3.6-.8 5.6-3.8 4.8-6.8-.6-2.2-2.2-3.6-4.1-3.8" />
      <path d="m14.2 7.2 4.2-1.4-1.1 4" />
    </Glyph>
  );
}

export function IconNodes(props: IconProps) {
  return (
    <Glyph {...props}>
      <path d="m5 16 5.2-8.2L15 13l4-6" />
      <circle cx="5" cy="16" r="1.4" fill="currentColor" />
      <circle cx="10.2" cy="7.8" r="1.4" fill="currentColor" />
      <circle cx="15" cy="13" r="1.4" fill="currentColor" />
      <circle cx="19" cy="7" r="1.4" fill="currentColor" />
    </Glyph>
  );
}

export function IconPen(props: IconProps) {
  return (
    <Glyph {...props}>
      <path d="m13.2 5.2 5.6 5.6" />
      <path d="m4.8 19.2 1.2-4.6L15.2 5.4l3.4 3.4L9.4 18z" />
    </Glyph>
  );
}

export function IconHand(props: IconProps) {
  return (
    <Glyph {...props}>
      <path d="M8 11.2V6.8a1.2 1.2 0 0 1 2.4 0V11" />
      <path d="M10.4 10.2V5.6a1.2 1.2 0 0 1 2.4 0v5" />
      <path d="M12.8 10.6V7.1a1.2 1.2 0 0 1 2.4 0v6.2" />
      <path d="M8 11.5 6.6 10a1.3 1.3 0 0 0-2 .3c-.8 1.6.2 3.2 1.6 4.6 1.2 1.2 2.6 2.6 4.6 2.6h2.4c2.4 0 4.2-1.6 4.2-3.8v-2.2" />
    </Glyph>
  );
}

export function IconMirror(props: IconProps) {
  return (
    <Glyph {...props}>
      <path d="M12 4v16" />
      <path d="M8.5 7.5 5 12l3.5 4.5" />
      <path d="M15.5 7.5 19 12l-3.5 4.5" />
    </Glyph>
  );
}

export function IconDuplicate(props: IconProps) {
  return (
    <Glyph {...props}>
      <rect x="7.5" y="7.5" width="11" height="11" rx="1.5" />
      <path d="M7.5 16.5H6A1.5 1.5 0 0 1 4.5 15V6A1.5 1.5 0 0 1 6 4.5h9A1.5 1.5 0 0 1 16.5 6v1.5" />
    </Glyph>
  );
}

export function IconUndo(props: IconProps) {
  return (
    <Glyph {...props}>
      <path d="M8 8H4.5V4.5" />
      <path d="M5 8.2A8 8 0 1 1 4.6 14" />
    </Glyph>
  );
}

export function IconRedo(props: IconProps) {
  return (
    <Glyph {...props}>
      <path d="M16 8h3.5V4.5" />
      <path d="M19 8.2A8 8 0 1 0 19.4 14" />
    </Glyph>
  );
}

export function IconDownload(props: IconProps) {
  return (
    <Glyph {...props}>
      <path d="M12 4.5v10" />
      <path d="m8 11 4 4 4-4" />
      <path d="M5 18.5h14" />
    </Glyph>
  );
}

export function IconTrash(props: IconProps) {
  return (
    <Glyph {...props}>
      <path d="M5 7.5h14" />
      <path d="M9 7.5V5.8A1.3 1.3 0 0 1 10.3 4.5h3.4A1.3 1.3 0 0 1 15 5.8v1.7" />
      <path d="m6.5 7.5.8 11.2A1.5 1.5 0 0 0 8.8 20h6.4a1.5 1.5 0 0 0 1.5-1.3l.8-11.2" />
    </Glyph>
  );
}

export function IconImage(props: IconProps) {
  return (
    <Glyph {...props}>
      <rect x="4" y="5" width="16" height="14" rx="1.6" />
      <path d="m4 15 4.2-3.4 3.2 2.6L16 10l4 3.5" />
      <circle cx="9" cy="9" r="1" fill="currentColor" stroke="none" />
    </Glyph>
  );
}

export function IconZoomIn(props: IconProps) {
  return (
    <Glyph {...props}>
      <circle cx="11" cy="11" r="5.5" />
      <path d="m15.2 15.2 4 4" />
      <path d="M11 8.5v5M8.5 11h5" />
    </Glyph>
  );
}

export function IconZoomOut(props: IconProps) {
  return (
    <Glyph {...props}>
      <circle cx="11" cy="11" r="5.5" />
      <path d="m15.2 15.2 4 4" />
      <path d="M8.5 11h5" />
    </Glyph>
  );
}

export function IconFit(props: IconProps) {
  return (
    <Glyph {...props}>
      <path d="M9 4.5H5.5V8" />
      <path d="M15 4.5h3.5V8" />
      <path d="M9 19.5H5.5V16" />
      <path d="M15 19.5h3.5V16" />
      <rect x="8" y="8" width="8" height="8" rx="1" />
    </Glyph>
  );
}

export function IconEye(props: IconProps) {
  return (
    <Glyph {...props}>
      <path d="M3.5 12S7 7 12 7s8.5 5 8.5 5-3.5 5-8.5 5S3.5 12 3.5 12z" />
      <circle cx="12" cy="12" r="2.2" />
    </Glyph>
  );
}

export function IconEyeOff(props: IconProps) {
  return (
    <Glyph {...props}>
      <path d="M4 5.5 19 18" />
      <path d="M9.2 6.4A9 9 0 0 1 12 6c5 0 8.5 5 8.5 5a16 16 0 0 1-3.2 3.4" />
      <path d="M6.4 8.2C4.6 9.6 3.5 12 3.5 12S7 17 12 17c.8 0 1.5-.1 2.2-.3" />
    </Glyph>
  );
}

export function IconFlip(props: IconProps) {
  return (
    <Glyph {...props}>
      <path d="M12 4v16" />
      <path d="M7 8 4.5 12 7 16" />
      <rect x="14" y="7" width="5.5" height="10" rx="1" />
    </Glyph>
  );
}

export function IconSplit(props: IconProps) {
  return (
    <Glyph {...props}>
      <rect x="3.5" y="6" width="7" height="12" rx="1.2" />
      <rect x="13.5" y="6" width="7" height="12" rx="1.2" />
      <path d="M10.5 12h3" />
    </Glyph>
  );
}
