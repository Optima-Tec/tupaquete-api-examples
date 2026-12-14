// «Cambiar conductor»'s texts in the three languages of the examples — the button in an assigned
// route's "Línea de ruta" and its popup. Its reference card on the "Endpoints" page reads
// ROUTES_CATALOG (strings.ts).
// Copied from the static viewer (examples/shared/viewer-template.html, RD_STRINGS).

import type { Lang } from "../directory/types";

const es = {
    rdTitle: "Cambiar conductor", rdCurrent: "Conductor actual", rdNew: "Conductor nuevo", rdSame: "(el actual)",
    rdNote: "Solo una ruta asignada, que no ha arrancado, cambia de conductor. El conductor nuevo la ve la próxima vez que su app cargue sus rutas.",
    rdSave: "Guardar", rdSaving: "Guardando…", rdCancel: "Cancelar",
    rdDone: (name: string): string => `Conductor cambiado: ahora la ruta es de ${name}.`,
    rdDemo: "Con datos de ejemplo no se cambia nada: vuelve a tus rutas.",
    rdFailed: "No se pudo cambiar el conductor.",
    rdErrors: {
        route_not_assignable: "Esta ruta ya arrancó o se cerró: solo una ruta asignada, sin iniciar, puede cambiar de conductor.",
        route_changed: "La ruta cambió mientras se cambiaba su conductor. No se guardó nada: vuelve a abrirla e intenta de nuevo.",
        driver_not_found: "Ese mensajero no es de la sucursal de tu llave. Elige uno de la lista: GET /v1/drivers trae solo esos.",
        driver_inactive: "Ese mensajero está inactivo y no puede recibir rutas nuevas. Elige otro.",
        not_found: "Esa ruta ya no existe o es de otra sucursal.",
    } as Record<string, string>,
};

export type DriverChangeStrings = typeof es;

const pt: DriverChangeStrings = {
    rdTitle: "Trocar motorista", rdCurrent: "Motorista atual", rdNew: "Motorista novo", rdSame: "(o atual)",
    rdNote: "Só uma rota atribuída, que não começou, troca de motorista. O motorista novo a vê da próxima vez que o app dele carregar as rotas.",
    rdSave: "Salvar", rdSaving: "Salvando…", rdCancel: "Cancelar",
    rdDone: (name) => `Motorista trocado: agora a rota é de ${name}.`,
    rdDemo: "Com dados de exemplo nada muda: volte às suas rotas.",
    rdFailed: "Não foi possível trocar o motorista.",
    rdErrors: {
        route_not_assignable: "Esta rota já começou ou foi encerrada: só uma rota atribuída, que não começou, pode trocar de motorista.",
        route_changed: "A rota mudou enquanto o motorista era trocado. Nada foi salvo: abra-a de novo e tente outra vez.",
        driver_not_found: "Esse motorista não é da filial da sua chave. Escolha um da lista: GET /v1/drivers traz só esses.",
        driver_inactive: "Esse motorista está inativo e não pode receber rotas novas. Escolha outro.",
        not_found: "Essa rota não existe mais ou é de outra filial.",
    },
};

const en: DriverChangeStrings = {
    rdTitle: "Change driver", rdCurrent: "Current driver", rdNew: "New driver", rdSame: "(current)",
    rdNote: "Only an assigned route, not yet started, changes its driver. The new driver sees it the next time their app loads its routes.",
    rdSave: "Save", rdSaving: "Saving…", rdCancel: "Cancel",
    rdDone: (name) => `Driver changed: the route is now ${name}'s.`,
    rdDemo: "Sample data changes nothing: go back to your routes.",
    rdFailed: "The driver could not be changed.",
    rdErrors: {
        route_not_assignable: "This route has started or is closed: only an assigned route, not yet started, can change its driver.",
        route_changed: "The route changed while its driver was being changed. Nothing was written: open it again and retry.",
        driver_not_found: "That driver is not from your key's branch. Pick one from the list: GET /v1/drivers answers only those.",
        driver_inactive: "That driver is inactive and cannot take new routes. Pick another one.",
        not_found: "That route no longer exists or belongs to another branch.",
    },
};

export const DRIVER_CHANGE: Record<Lang, DriverChangeStrings> = { es, en, pt };
