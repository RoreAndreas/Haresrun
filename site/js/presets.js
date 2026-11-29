/*
 * Parcours fournis avec une clé d'accès : visibles par toute personne qui
 * entre cette clé, en tête de « Mes trajets », non modifiables.
 * Classés par empreinte SHA-256 de la clé (la clé n'apparaît pas en clair).
 *
 * Semi-marathon Kaydan 2026 (21 097,5 m, certifié World Athletics – AIMS) :
 * tracé reconstitué d'après la carte et l'itinéraire officiels publiés sur
 * midaa.net/parcours (départ RTI au Plateau, arrivée Palais des Sports à
 * Treichville), recalé sur les rues d'OpenStreetMap. Tracé indicatif : le
 * jour J, la signalisation et les consignes de l'organisation font foi.
 */
(() => {
  'use strict';
  const KAYDAN_SEMI_2026 = {
    "id": "preset-kaydan-semi-2026",
    "name": "Semi-marathon Kaydan 2026",
    "distance": 21097.5,
    "loop": false,
    "source": "official",
    "points": [
      {
        "lat": 5.325597,
        "lng": -4.019712,
        "label": "RTI – Radio Côte d’Ivoire, Plateau"
      },
      {
        "lat": 5.325291,
        "lng": -4.022543,
        "label": "Pharmacie du Longchamp"
      },
      {
        "lat": 5.335411,
        "lng": -4.023847,
        "label": "Bibliothèque nationale"
      },
      {
        "lat": 5.32343,
        "lng": -4.015894,
        "label": "Feu AIP"
      },
      {
        "lat": 5.316273,
        "lng": -4.019646,
        "label": "Place de la République"
      },
      {
        "lat": 5.312059,
        "lng": -4.019371,
        "label": "Pont Félix-Houphouët-Boigny"
      },
      {
        "lat": 5.289498,
        "lng": -3.991112,
        "label": "Boulevard de Marseille (Drocolor)"
      },
      {
        "lat": 5.272145,
        "lng": -3.974608,
        "label": "Collège Notre-Dame d’Afrique, Biétry"
      },
      {
        "lat": 5.281498,
        "lng": -3.978747,
        "label": "Avenue Vanié Bi Tra"
      },
      {
        "lat": 5.292853,
        "lng": -3.985488,
        "label": "Zone 4"
      },
      {
        "lat": 5.296254,
        "lng": -3.993084,
        "label": "Centre artisanal"
      },
      {
        "lat": 5.296976,
        "lng": -4.007244,
        "label": "Palais des Sports, Treichville"
      }
    ],
    "path": "_do_@dbpWbAAE~QHLqEjEc@RihAUCjBgAAfA@BkB~q@NyMGvB@DuLz[F?tAzM?t@I`AiA@aFxEC?mOoBsFjAa@_@gBE{AHeA`EeOlE}@Fk@f@s@HsAv@Cn@Hf@X`@b@Tb@lAzGt@k@u@j@VvAfJlM`D_CzJbN}AjAqFhD@VVBhAj@CN}@j@|By@hr@u@lNsQl@GjBeBnAcBrAkCxMeDHRRCZ^hCaBx@s@`AmAl@cAnUqm@tDcD^kAQ{BNcAhZyv@lC}HZmCx@wEZcBn@sBpCqFLFLf@EVi@dADLf@Xg@YEMh@eADWMg@MGrA{BVUn@WF_@UY`GyD~GuDo@o@n@n@jEgCl@q@|@GfFoApGkB~E_Ai@oAh@nArAa@rUyM~@s@tAeBFd@Ge@tJmXFMVBXSvB{E{HkEGe@aAsByHeOmCnG}A`DgD}A_EfJmRfa@sE`Ke@vA{G`OvAx@h@t@yFhDgGbDaGxDWCeCaBwA_@yXe@BqC{LpJeBDc@v]oBrDuHnPUx@vC|LlDfLe@lAcHdBeAxBNr@r@DhCh@hIvCbBPe@jASSRRcI`T",
    "note": "Parcours certifié World Athletics – AIMS (21 097,5 m). Tracé indicatif d’après la carte officielle (midaa.net)."
  };
  HR.presets = {
    // clé actuelle
    '87a8f9d27759d2c3b7fc72d30b7207bd035a0d69a1ff84c1e2de227551f37500': [KAYDAN_SEMI_2026],
  };
})();
