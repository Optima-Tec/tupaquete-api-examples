// What "ver datos de ejemplo" is, said on every screen that offers it: the data is made up and lives
// in the page, nothing was asked of the API or saved, and the mode is for seeing the screen before a key.

import type { Lang } from "./directory/types";

export const DEMO_NOTICE: Record<Lang, string> = {
    es: "Datos inventados que viven en esta página: no se llamó al API ni se guardó nada. Sirven para ver la pantalla antes de tener tu llave.",
    pt: "Dados inventados que vivem nesta página: a API não foi chamada e nada foi salvo. Servem para ver a tela antes de ter a sua chave.",
    en: "Made-up data that lives in this page: the API was not called and nothing was saved. It shows the screen before you have your key.",
};
