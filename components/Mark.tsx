// The Morse mark, one ink (#F1F2F4 on dark grounds), from trymorse.ai's own favicon.svg.
export default function Mark({ size = 22 }: { size?: number }) {
  return (
    <svg width={size} height={size} viewBox="-12 -12 24 24" aria-hidden="true">
      <path fill="#F1F2F4" d="M-0.8 -12C-0.8 -7 -5.8 -2 -10.8 -2C-5.8 -2 -0.8 3 -0.8 8Z" />
      <path fill="#F1F2F4" d="M0.8 -8C0.8 -3 5.8 2 10.8 2C5.8 2 0.8 7 0.8 12Z" />
    </svg>
  );
}
