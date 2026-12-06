import React, { useEffect, useRef, useState } from "react";
import { Html5Qrcode } from "html5-qrcode";
import { Camera, X, Keyboard } from "lucide-react";

interface QrScannerModalProps {
  title?: string;
  onScan: (decodedText: string) => void;
  onClose: () => void;
}

export function QrScannerModal({ title = "Scan Book / Member QR or Barcode", onScan, onClose }: QrScannerModalProps) {
  const [camError, setCamError] = useState("");
  const [manualVal, setManualVal] = useState("");
  const scannerRef = useRef<Html5Qrcode | null>(null);

  useEffect(() => {
    const regionId = "lms-qr-reader";
    const qr = new Html5Qrcode(regionId);
    scannerRef.current = qr;
    let mounted = true;

    qr.start(
      { facingMode: "environment" },
      { fps: 10, qrbox: { width: 220, height: 220 } },
      (decodedText) => {
        if (!mounted) return;
        mounted = false;
        qr.stop().catch(() => {}).finally(() => onScan(decodedText));
      },
      () => {}
    ).catch((err) => {
      if (mounted) {
        setCamError("Camera unavailable or permission denied. Use a USB barcode scanner or enter/paste the code below.");
      }
      console.debug(err);
    });

    return () => {
      mounted = false;
      if (scannerRef.current) {
        scannerRef.current.stop().catch(() => {});
      }
    };
  }, [onScan]);

  const submitManual = (e: React.FormEvent) => {
    e.preventDefault();
    if (manualVal.trim()) onScan(manualVal.trim());
  };

  return (
    <div className="fixed inset-0 z-50 bg-slate-950/65 backdrop-blur-xs grid place-items-center p-4" onClick={onClose}>
      <div
        className="w-full max-w-md rounded-2xl border border-slate-200 dark:border-slate-800 bg-white dark:bg-slate-900 p-5 shadow-2xl space-y-4"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2 font-semibold text-sm">
            <Camera className="w-4 h-4 text-blue-600" />
            <span>{title}</span>
          </div>
          <button type="button" onClick={onClose} className="p-1 rounded-lg hover:bg-slate-100 dark:hover:bg-slate-800 cursor-pointer">
            <X className="w-4 h-4" />
          </button>
        </div>

        <div id="lms-qr-reader" className="w-full overflow-hidden rounded-xl bg-slate-950 min-h-[220px]" />

        {camError && (
          <div className="text-xs rounded-lg bg-amber-50 dark:bg-amber-950/40 text-amber-800 dark:text-amber-300 px-3 py-2 border border-amber-200 dark:border-amber-800">
            {camError}
          </div>
        )}

        <form onSubmit={submitManual} className="space-y-2">
          <label className="text-xs font-medium text-slate-500 flex items-center gap-1.5">
            <Keyboard className="w-3.5 h-3.5" /> USB Barcode / Manual QR Payload (Book ID, ISBN, or LMS-BOOK|...)
          </label>
          <div className="flex gap-2">
            <input
              autoFocus
              value={manualVal}
              onChange={(e) => setManualVal(e.target.value)}
              placeholder="e.g. LMS-BOOK|ID:1|ISBN:... or 978-0132350884"
              className="flex-1 rounded-lg border border-slate-200 dark:border-slate-700 bg-white dark:bg-slate-950 px-3 py-2 text-xs outline-none focus:border-blue-500"
            />
            <button type="submit" className="px-3.5 py-2 rounded-lg bg-blue-600 text-white text-xs font-semibold hover:bg-blue-700 cursor-pointer">
              Apply
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
