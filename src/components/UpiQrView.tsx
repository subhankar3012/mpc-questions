interface Props {
  staticQrUrl: string;
  upiId?: string;
  className?: string;
  // Backward compatibility props (unused in static mode)
  amount?: number;
  upiName?: string;
}

export function UpiQrView({
  staticQrUrl,
  upiId = "mpcquestions@upi",
  className = "",
}: Props) {
  return (
    <div className={`flex flex-col items-center ${className}`}>
      {/* Official Authentic QR Code Container */}
      <div className="relative rounded-2xl border-2 border-[#D9DEE5] bg-white p-3.5 shadow-paper transition-all hover:border-[#2563EB]">
        <img
          src={staticQrUrl}
          alt={`Official UPI QR Code (${upiId})`}
          width={256}
          height={256}
          className="h-56 w-56 sm:h-64 sm:w-64 object-contain rounded-xl"
          loading="eager"
        />

        {/* Status Pill */}
        <div className="mt-2.5 flex items-center justify-center">
          <span className="inline-flex items-center gap-1.5 rounded-full bg-[#F7F7F4] border border-[#D9DEE5] px-2.5 py-0.5 font-mono text-[10px] font-bold text-[#081C2C]">
            <span className="h-1.5 w-1.5 rounded-full bg-emerald-500 animate-pulse" />
            Official UPI QR Code
          </span>
        </div>
      </div>
    </div>
  );
}
