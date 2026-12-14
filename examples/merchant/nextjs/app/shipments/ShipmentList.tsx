// The list under the filters: the count, the cards, the empty state or the refusal, the
// spinner (or «Buscando...» under cards already shown) and «Cargar más».

import { problemText } from "./format";
import { ShipmentCard } from "./ShipmentCard";
import type { ShipmentsStrings } from "./strings";
import type { FetchFailure } from "./types";
import type { ShipmentList as List } from "./useShipmentList";

interface ShipmentListProps {
    t: ShipmentsStrings;
    list: List;
    printable: boolean;
    onPrint: (trackingNumber: string) => void;
}

function Refusal({ t, failure }: { t: ShipmentsStrings; failure: FetchFailure }) {
    return (
        <div className="rt-empty">
            {problemText(t, failure)}
            {failure.problem?.request_id && <div className="rid">request_id: {failure.problem.request_id}</div>}
        </div>
    );
}

function Loading({ t, list }: { t: ShipmentsStrings; list: List }) {
    if (!list.loading) return null;
    return list.rows.length ? <p className="sh-count">{t.shLoading}</p> : <div className="spinner" role="status" />;
}

export function ShipmentList({ t, list, printable, onPrint }: ShipmentListProps) {
    const empty = list.loaded && !list.loading && !list.error && !list.rows.length;
    return (
        <div id="sh-list">
            {list.loaded && !list.error && !(list.loading && !list.rows.length) && <p className="sh-count">{t.shResults(list.rows.length, list.hasMore)}</p>}
            <div className="sh-cards">
                {list.rows.map((shipment) => (
                    <ShipmentCard key={shipment.tracking_number} t={t} shipment={shipment} open={list.open.has(shipment.tracking_number)}
                        printable={printable} onToggle={list.toggle} onPrint={onPrint} />
                ))}
            </div>
            {empty && <div className="sh-empty"><strong>{t.shEmpty}</strong><span>{t.shEmptyHint}</span></div>}
            {list.error && <Refusal t={t} failure={list.error} />}
            <Loading t={t} list={list} />
            {list.hasMore && !list.loading && <button type="button" className="sh-more" onClick={list.loadMore}>{t.shLoadMore}</button>}
        </div>
    );
}
