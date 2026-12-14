// The reference of GET /v1/branches (merchant keys), for the "Endpoints" page: what it answers,
// with a real payload. The live reference is /v1/docs.

import { type CatalogLabels, Endpoint, Status } from "../directory/CustomersCatalog";
import { CATALOG } from "../directory/strings";
import type { Lang } from "../directory/types";
import { BRANCHES_CATALOG } from "./strings";

const SAMPLE_BRANCHES = `{
  "data": [
    { "id": "3f1c2b4a-5d6e-4f70-8a9b-0c1d2e3f4a5b", "slug": "central", "name": "Central", "timezone": "America/Costa_Rica", "active": true },
    { "id": "7a2d3c4b-6e5f-4a81-9b0c-1d2e3f4a5b6c", "slug": "escazu", "name": "Escazú", "timezone": "America/Costa_Rica", "active": true }
  ],
  "meta": { "request_id": "1e2d3c4b-5a69-4788-9a0b-c1d2e3f4a5b6", "count": 2 }
}`;

export function BranchesCatalog({ lang, labels }: { lang: Lang; labels: CatalogLabels }) {
    const c = BRANCHES_CATALOG[lang];
    return (
        <Endpoint method="GET" path="/v1/branches" name={c.branchesApiName} lead={c.branchesApiDesc}
            labels={labels} optional={CATALOG[lang].optional} params={[]}>
            <Status code={200} color="--success" label={c.resp200Branches}><pre>{SAMPLE_BRANCHES}</pre></Status>
            <Status code={403} color="--error" label={c.resp403Merchant}>
                <p className="api-lead" style={{ margin: 0 }}>{c.resp403MerchantText}</p>
            </Status>
        </Endpoint>
    );
}
