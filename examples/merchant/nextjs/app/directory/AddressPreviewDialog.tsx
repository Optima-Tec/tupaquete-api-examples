"use client";

// "View location": one address on a map, in a popup — the admin panel's preview.

import { useEffect } from "react";
import { LeafletMap } from "./LeafletMap";
import type { DirectoryStrings } from "./strings";
import type { CustomerAddress } from "./types";

interface AddressPreviewDialogProps {
    t: DirectoryStrings;
    address: CustomerAddress;
    onClose: () => void;
}

export function AddressPreviewDialog({ t, address, onClose }: AddressPreviewDialogProps) {
    useEffect(() => {
        const onKey = (event: KeyboardEvent) => { if (event.key === "Escape") onClose(); };
        document.addEventListener("keydown", onKey);
        return () => document.removeEventListener("keydown", onKey);
    }, [onClose]);

    const district = address.district
        ? `${address.district.name} · ${address.district.canton} · ${address.district.province}`
        : t.noDistrict;
    const line2 = [address.address_detail, district].filter(Boolean).join(" · ");

    return (
        <div className="dir-overlay" role="dialog" aria-modal="true" aria-label={t.previewTitle}
            onClick={(event) => { if (event.target === event.currentTarget) onClose(); }}>
            <div className="dir-modal">
                <header>
                    <div style={{ minWidth: 0 }}>
                        <h4>{t.previewTitle}</h4>
                        <p>{address.address_text}{line2 ? ` · ${line2}` : ""}</p>
                    </div>
                    <button type="button" className="btn-sm" aria-label={t.close} onClick={onClose}>✕</button>
                </header>
                <div className="body">
                    {address.location
                        ? <LeafletMap center={address.location} zoom={16} pin={address.location} />
                        : <p className="muted-note" style={{ margin: 0 }}>{t.noLocationHint}</p>}
                </div>
            </div>
        </div>
    );
}
