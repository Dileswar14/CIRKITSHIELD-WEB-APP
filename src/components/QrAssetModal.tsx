import { useEffect, useState } from 'react';
import QRCode from 'qrcode';
import { Printer, QrCode, X } from 'lucide-react';
import { SAMPLE_QR_ASSETS } from '../services/slaAndExport';
import { useRouter } from '../router/RouterContext';
import { PoleAsset } from '../types/hazard';

interface QrAssetModalProps {
  isOpen: boolean;
  onClose: () => void;
}

export function QrAssetModal({ isOpen, onClose }: QrAssetModalProps) {
  const { navigate } = useRouter();
  const [selectedAsset, setSelectedAsset] = useState<PoleAsset>(SAMPLE_QR_ASSETS[0]);
  const [customAssetId, setCustomAssetId] = useState('');
  const [qrDataUrl, setQrDataUrl] = useState<string>('');

  const activeAssetId = customAssetId.trim().toUpperCase() || selectedAsset.assetId;
  const origin =
    typeof window !== 'undefined' ? window.location.origin : 'https://cirkitshield.app';
  const qrUrl = `${origin}/report?asset=${encodeURIComponent(
    activeAssetId
  )}&city=${encodeURIComponent(selectedAsset.city)}&zone=${encodeURIComponent(
    selectedAsset.zone
  )}&cat=${selectedAsset.assetType === 'transformer' ? 'transformer_fault' : 'damaged_pole'}`;

  useEffect(() => {
    if (!isOpen) return;
    QRCode.toDataURL(qrUrl, {
      width: 240,
      margin: 2,
      color: { dark: '#011C4A', light: '#FFFFFF' },
    })
      .then(setQrDataUrl)
      .catch(() => setQrDataUrl(''));
  }, [isOpen, qrUrl]);

  if (!isOpen) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#011C4A]/50 dark:bg-black/70 p-4"
      role="dialog"
      aria-modal="true"
      aria-label="Pole & Transformer QR Code Sticker Generator"
    >
      <div className="bg-white dark:bg-[#071636] border border-slate-200 dark:border-[#1E3A73] border-t-4 border-t-[#0064FE] rounded-2xl max-w-lg w-full p-5 sm:p-6 space-y-4 shadow-2xl">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <span className="w-9 h-9 rounded-xl bg-[#0064FE] text-white flex items-center justify-center">
              <QrCode className="w-5 h-5" />
            </span>
            <div>
              <h2 className="text-base font-bold text-[#011C4A] dark:text-white">
                Pole &amp; Transformer QR Label Generator
              </h2>
              <p className="text-xs text-slate-500 dark:text-slate-300">
                Scan sticker to pre-fill asset ID and detect repeat faults.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Close QR Generator"
            className="w-8 h-8 rounded-lg border border-slate-200 dark:border-[#1E3A73] flex items-center justify-center text-slate-600 dark:text-slate-300 cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div className="space-y-1">
            <label
              htmlFor="qr-asset-select"
              className="block text-xs font-semibold text-[#011C4A] dark:text-slate-200"
            >
              Registered Asset Preset
            </label>
            <select
              id="qr-asset-select"
              value={selectedAsset.assetId}
              onChange={(e) => {
                const found = SAMPLE_QR_ASSETS.find((a) => a.assetId === e.target.value);
                if (found) setSelectedAsset(found);
                setCustomAssetId('');
              }}
              className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-[#1E3A73] bg-[#F3F6FB] dark:bg-[#041029] text-xs font-medium text-[#011C4A] dark:text-white"
            >
              {SAMPLE_QR_ASSETS.map((asset) => (
                <option key={asset.assetId} value={asset.assetId}>
                  {asset.assetId} ({asset.zone})
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <label
              htmlFor="qr-custom-id"
              className="block text-xs font-semibold text-[#011C4A] dark:text-slate-200"
            >
              Or Custom Asset ID
            </label>
            <input
              id="qr-custom-id"
              type="text"
              value={customAssetId}
              onChange={(e) => setCustomAssetId(e.target.value)}
              placeholder="e.g., BHL-POLE-SEC6-88"
              className="w-full h-10 px-3 rounded-lg border border-slate-300 dark:border-[#1E3A73] bg-[#F3F6FB] dark:bg-[#041029] font-mono text-xs text-[#011C4A] dark:text-white"
            />
          </div>
        </div>

        {/* Printable Sticker Preview */}
        <div className="p-4 rounded-xl bg-[#F3F6FB] dark:bg-[#041029] border border-slate-200 dark:border-[#1E3A73] flex flex-col sm:flex-row items-center gap-4">
          {qrDataUrl && (
            <img
              src={qrDataUrl}
              alt={`QR sticker for ${activeAssetId}`}
              className="w-36 h-36 rounded-lg border border-slate-200 bg-white p-1.5 shrink-0"
            />
          )}
          <div className="space-y-1.5 text-xs">
            <div className="font-mono font-bold text-sm text-[#0064FE] dark:text-[#60A5FA]">
              {activeAssetId}
            </div>
            <div className="font-semibold text-[#011C4A] dark:text-white">
              {selectedAsset.zone}, {selectedAsset.city}
            </div>
            <p className="text-slate-600 dark:text-slate-300 leading-snug">
              {selectedAsset.landmark}
            </p>
            <p className="text-[11px] font-semibold text-[#FF6500] dark:text-[#FF9C00]">
              Scan from 10m+ safe distance · Emergency: 112
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t border-slate-200 dark:border-[#1E3A73]/60">
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 rounded-lg border border-slate-300 dark:border-[#1E3A73] text-xs font-semibold text-[#011C4A] dark:text-white hover:bg-[#F3F6FB] dark:hover:bg-[#0B1F48] cursor-pointer"
          >
            <Printer className="w-3.5 h-3.5" />
            <span>Print QR Sticker</span>
          </button>

          <button
            type="button"
            onClick={() => {
              onClose();
              navigate('/report', {
                preselectedCategory:
                  selectedAsset.assetType === 'transformer'
                    ? 'transformer_fault'
                    : 'damaged_pole',
                qrAsset: {
                  assetId: activeAssetId,
                  city: selectedAsset.city,
                  zone: selectedAsset.zone,
                  landmark: selectedAsset.landmark,
                  category:
                    selectedAsset.assetType === 'transformer'
                      ? 'transformer_fault'
                      : 'damaged_pole',
                },
              });
            }}
            className="px-4 py-2 rounded-lg bg-[#0064FE] hover:bg-[#0052D4] text-white text-xs font-semibold cursor-pointer"
          >
            Simulate Scan &rarr; Open Form
          </button>
        </div>
      </div>
    </div>
  );
}
