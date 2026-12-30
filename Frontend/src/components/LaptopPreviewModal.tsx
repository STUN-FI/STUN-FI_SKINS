'use client';

import React, { useEffect, useRef } from 'react';

type PreviewDeviceType = 'laptop' | 'phone' | 'controller' | 'others';

type LaptopPreviewModalProps = {
  imageUrl?: string;
  background?: string;
  deviceType?: PreviewDeviceType;
  surface?: 'top-lid' | 'keyboard-deck' | 'bottom-base';
  title?: string;
  onClose: () => void;
};

const SURFACE_LABELS: Record<NonNullable<LaptopPreviewModalProps['surface']>, string> = {
  'top-lid': 'Top Lid',
  'keyboard-deck': 'Keyboard Deck',
  'bottom-base': 'Bottom Base',
};

export default function LaptopPreviewModal({
  imageUrl,
  background,
  deviceType = 'laptop',
  surface = 'top-lid',
  title,
  onClose,
}: LaptopPreviewModalProps) {
  const closeButtonRef = useRef<HTMLButtonElement | null>(null);

  useEffect(() => {
    if (!imageUrl && !background) return;

    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeButtonRef.current?.focus();
    const handleEscape = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    document.addEventListener('keydown', handleEscape);

    return () => {
      document.removeEventListener('keydown', handleEscape);
      document.body.style.overflow = previousOverflow;
    };
  }, [background, imageUrl, onClose]);

  if (!imageUrl && !background) {
    return null;
  }

  const heading = title || (
    deviceType === 'phone'
      ? 'Phone design preview'
      : deviceType === 'controller'
      ? 'Controller design preview'
      : deviceType === 'others'
      ? 'Item design preview'
      : `${SURFACE_LABELS[surface]} surface preview`
  );

  const helperText = deviceType === 'phone'
    ? 'This preview shows how the selected artwork sits on the phone screen and frame.'
    : deviceType === 'controller'
    ? 'This preview shows how the selected artwork sits across the controller body.'
    : deviceType === 'others'
    ? 'This preview shows the chosen design for your custom item.'
    : surface === 'keyboard-deck'
    ? 'The artwork covers the palm rest and deck area; the keyboard keys and trackpad are cut out for fitment.'
    : 'The preview shows how the uploaded artwork fits the selected laptop section. This is a visual guide and not the final printed layout.';

  return (
    <div
      className="fixed inset-0 z-[10000] bg-black/60 backdrop-blur-sm"
      onClick={onClose}
      role="presentation"
    >
      <div className="relative flex h-full w-full items-center justify-center p-3 sm:p-6">
        <div
          className="relative h-[92vh] w-[92vw] max-w-5xl overflow-hidden rounded-[1.75rem] bg-white shadow-2xl sm:rounded-[2rem]"
          onClick={(event) => event.stopPropagation()}
          role="dialog"
          aria-modal="true"
          aria-labelledby="device-preview-title"
        >
          <button
            ref={closeButtonRef}
            type="button"
            onClick={onClose}
            className="absolute right-4 top-4 z-10 inline-flex h-11 w-11 items-center justify-center rounded-full bg-black text-white transition hover:bg-neutral-900 focus:outline-none focus:ring-2 focus:ring-[#2f8f8f]"
            aria-label="Close preview"
          >
            <i className="bx bx-x" />
          </button>

          <div className="px-6 pb-6 pt-12 text-center">
            <p className="text-xs font-semibold uppercase tracking-[0.24em] text-black/60">Live preview</p>
            <h2 id="device-preview-title" className="mt-2 text-2xl font-black text-black">{heading}</h2>
            <p className="mt-2 text-sm text-black/70">
              {helperText}
            </p>
          </div>

          <div className="relative mx-3 mb-5 flex min-h-[min(420px,52dvh)] items-center justify-center overflow-hidden rounded-[1.25rem] bg-[#f3f3f1] sm:mx-6 sm:mb-6 sm:min-h-[min(420px,62vh)] sm:rounded-[2rem]">
            {deviceType === 'phone' ? (
              <div className="relative h-[75%] w-[42%] min-w-[210px] max-w-[260px] rounded-[2.5rem] border-[10px] border-[#0f172a] bg-[#020617] shadow-[0_25px_50px_rgba(15,23,42,0.25)]">
                <div className="absolute left-1/2 top-3 h-2 w-20 -translate-x-1/2 rounded-full bg-slate-800" />
                <div className="absolute inset-[10px] overflow-hidden rounded-[1.9rem] bg-black">
                  {background ? (
                    <div className="h-full w-full" style={{ background }} />
                  ) : imageUrl ? (
                    <img src={imageUrl} alt="Phone design preview" className="h-full w-full object-cover" />
                  ) : null}
                </div>
              </div>
            ) : deviceType === 'controller' ? (
              <div className="relative h-[72%] w-[78%] max-w-[420px] rounded-[2.5rem] border border-slate-300 bg-gradient-to-b from-[#e5e7eb] to-[#cbd5e1] shadow-[0_25px_50px_rgba(15,23,42,0.18)]">
                <div className="absolute left-3 top-[18%] h-[64%] w-14 rounded-full bg-[#dbe2ea]" />
                <div className="absolute right-3 top-[18%] h-[64%] w-14 rounded-full bg-[#dbe2ea]" />
                <div className="absolute inset-x-[18%] top-[18%] bottom-[18%] rounded-[2rem] border border-white/50 bg-slate-900/10">
                  {background ? (
                    <div className="h-full w-full rounded-[2rem]" style={{ background }} />
                  ) : imageUrl ? (
                    <img src={imageUrl} alt="Controller design preview" className="h-full w-full rounded-[2rem] object-cover" />
                  ) : null}
                </div>
              </div>
            ) : deviceType === 'others' ? (
              <div className="relative flex h-[70%] w-[70%] max-w-[420px] items-center justify-center rounded-[2rem] border border-slate-200 bg-white shadow-[0_25px_50px_rgba(15,23,42,0.12)]">
                <div className="absolute inset-4 overflow-hidden rounded-[1.5rem] border border-slate-200 bg-slate-100">
                  {background ? (
                    <div className="h-full w-full" style={{ background }} />
                  ) : imageUrl ? (
                    <img src={imageUrl} alt="Item design preview" className="h-full w-full object-cover" />
                  ) : null}
                </div>
              </div>
            ) : (
              <>
                {background ? (
                  <div className="absolute inset-0" style={{ background }} />
                ) : imageUrl ? (
                  <img src={imageUrl} alt="Uploaded artwork preview" className="absolute inset-0 h-full w-full object-cover" />
                ) : null}

                {surface === 'keyboard-deck' ? (
                  <div className="absolute inset-0 pointer-events-none">
                    <div className="absolute left-1/2 top-1/2 h-[55%] w-[86%] -translate-x-1/2 -translate-y-1/2 rounded-[1.8rem] border border-white/20 bg-black/85 shadow-inner">
                      <div className="absolute left-5 top-5 right-5 bottom-24 rounded-[1.4rem] border border-white/10 bg-black/80">
                        <div className="grid h-full gap-2 p-4 pt-6">
                          <div className="grid grid-cols-15 gap-2">
                            {Array.from({ length: 15 }).map((_, index) => (
                              <div key={`row1-${index}`} className="h-2 rounded-sm bg-black/70" />
                            ))}
                          </div>
                          <div className="grid grid-cols-15 gap-2">
                            {Array.from({ length: 15 }).map((_, index) => (
                              <div key={`row2-${index}`} className="h-2 rounded-sm bg-black/70" />
                            ))}
                          </div>
                          <div className="grid grid-cols-15 gap-2">
                            {Array.from({ length: 15 }).map((_, index) => (
                              <div key={`row3-${index}`} className="h-2 rounded-sm bg-black/70" />
                            ))}
                          </div>
                          <div className="grid grid-cols-15 gap-2">
                            {Array.from({ length: 15 }).map((_, index) => (
                              <div key={`row4-${index}`} className="h-2 rounded-sm bg-black/70" />
                            ))}
                          </div>
                          <div className="mt-auto flex items-end justify-center">
                            <div className="h-10 w-[45%] rounded-2xl bg-black/70" />
                          </div>
                        </div>
                      </div>
                    </div>
                  </div>
                ) : null}
              </>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
