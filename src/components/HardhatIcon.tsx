export default function HardhatIcon({ className = 'w-5 h-5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="currentColor">
      <path d="M12 2C9.5 2 7.2 3.1 5.7 5H5a1 1 0 0 0-1 1v1c0 .6.4 1 1 1h.1C4.4 9.3 4 10.6 4 12v1H3a1 1 0 0 0 0 2h18a1 1 0 0 0 0-2h-1v-1c0-1.4-.4-2.7-1.1-3.9H19a1 1 0 0 0 1-1V6a1 1 0 0 0-1-1h-.7C16.8 3.1 14.5 2 12 2zm0 2c1.9 0 3.7.9 4.9 2.4A7 7 0 0 1 19 12v1H5v-1c0-2.1.9-4 2.4-5.3.1-.1.1-.1.2-.2A5.97 5.97 0 0 1 12 4zM3 16a1 1 0 0 0-1 1v1a3 3 0 0 0 3 3h14a3 3 0 0 0 3-3v-1a1 1 0 0 0-1-1H3zm1 2h16v.3a1 1 0 0 1-1 .7H5a1 1 0 0 1-1-.7V18z"/>
    </svg>
  );
}
