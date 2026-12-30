import type { InvoiceLineDraft, PaperworkInput } from './firestoreService';

export const EXTRACTED_EMITTER = {
  companyName: 'ETPBH BENZERAFA NAOUFAL',
  activity:
    "Entreprise d'installation des réseaux et de centrale téléphonique et électrique",
  siret: '1660476A14 - 43/00',
  tvaNumber: '43012031120',
  nif: '18643010359919200000',
  nis: '198643010359914',
  nin: '109861383035990008',
  address:
    'Cité 64 logts bat n°01 local 15 Sidi Bouyahia - MILA\nNIF: 18643010359919200000 | NIS: 198643010359914 | NIN: 109861383035990008',
  shortAddress: 'Cité 64 logts bat n°01 local 15 Sidi Bouyahia - MILA',
  email: 'ets.benz@gmail.com',
  phone: '0670438611 / Fax: 031474485',
  bankAccount: '003-00834-000149930097 BADR MILA',
  invoicePrefix: 'FAC',
  defaultTvaRate: 19,
  footerNotes:
    "Entreprise d'installation des réseaux et de centrale téléphonique et électrique\nRIB BADR MILA : 003-00834-000149930097",
};

export const EXTRACTED_CLIENT_AT = {
  name: 'EPE/SPA ALGERIE TELECOM',
  legalForm: 'Société par Actions (SPA) — EPE Secteur Public',
  rc: '02B 0018083-00/16',
  capital: '115 000 000 000,00 DA',
  hqAddress: 'Route Nationale n°05, Cinq Maisons, Mohammadia – 16200 – Alger',
  dotAddress: 'Route Nationale n°05, Polygone CNE, Constantine',
  nif: '000 216 001 808 33716001',
  nis: '000 216 290 656 936',
  formattedAddress:
    'Route Nationale n°05, Polygone CNE, Constantine (Siège: Cinq Maisons, Alger)\nRC: 02B 0018083-00/16 | NIF: 000 216 001 808 33716001 | NIS: 000 216 290 656 936',
};

export const EXTRACTED_PROFORMA = {
  invoiceNumber: 'PRO-2026-01',
  issueDate: '2026-08-02',
  dueDate: '2026-09-01',
  projectTitle: 'TRAVAUX DE DEVELOPPEMENT ODN OCC288-01 BEKIRA SUPERIEUR — CONSTANTINE',
  notes:
    'ODS N° AT/DOT/008/SDTO/DRA/RU-ODN/2025 du 09/04/2025 · BC N° 2500961 du 31/11/2025 · Contrat N° 138/SDFS/DAL/SA/2023 du 05/11/2023 · Travaux de développement ODN OCC288-01 Bekira Supérieur - Constantine',
  lines: [
    {
      inventoryItemId: '',
      description: '[RA502a] Pose de câble FO en conduite y compris fixation (ML)',
      quantity: 3461,
      unitPriceHt: 100,
      tvaRate: 19,
    },
    {
      inventoryItemId: '',
      description: '[RA503a] Pose de câble FO en aérien (ML)',
      quantity: 1820,
      unitPriceHt: 80,
      tvaRate: 19,
    },
    {
      inventoryItemId: '',
      description: '[RA504a] Pose de câble FO en façade y compris toute fourniture (ML)',
      quantity: 6144,
      unitPriceHt: 200,
      tvaRate: 19,
    },
    {
      inventoryItemId: '',
      description:
        '[RA602] Étiquetage de tous types de câble aux chambres, épissures, têtes et répartiteurs (U)',
      quantity: 420,
      unitPriceHt: 200,
      tvaRate: 19,
    },
    {
      inventoryItemId: '',
      description: "[RA605] Pose et installation pour tout type d'armoire passif (SRO) (U)",
      quantity: 1,
      unitPriceHt: 19950,
      tvaRate: 19,
    },
    {
      inventoryItemId: '',
      description: "[2305] Percement d'ouvrages par carottage pour passage de fourreau (U)",
      quantity: 8,
      unitPriceHt: 800,
      tvaRate: 19,
    },
    {
      inventoryItemId: '',
      description: "[4005] Réalisation d'une prise de terre < 5 Ohms y compris accessoires (U)",
      quantity: 1,
      unitPriceHt: 51750,
      tvaRate: 19,
    },
    {
      inventoryItemId: '',
      description: '[RA800] Mise en place des coupleurs optique "splitter" (U)',
      quantity: 14,
      unitPriceHt: 1000,
      tvaRate: 19,
    },
    {
      inventoryItemId: '',
      description:
        "[RA801] Installation des boîtiers de raccordement abonnés à l'extérieur (U)",
      quantity: 108,
      unitPriceHt: 1500,
      tvaRate: 19,
    },
    {
      inventoryItemId: '',
      description:
        '[RA802] Installation des boîtiers de raccordement des abonnés en chambres (U)',
      quantity: 13,
      unitPriceHt: 1500,
      tvaRate: 19,
    },
    {
      inventoryItemId: '',
      description:
        '[RA804] Raccordement, test et mesure de brin de câble FO (joints, têtes et SRO) (U)',
      quantity: 432,
      unitPriceHt: 1000,
      tvaRate: 19,
    },
    {
      inventoryItemId: '',
      description: '[506] Poteaux simple de 6,25 m (U)',
      quantity: 5,
      unitPriceHt: 2885,
      tvaRate: 19,
    },
    {
      inventoryItemId: '',
      description: '[507] Poteaux simple de 7,00 m (U)',
      quantity: 2,
      unitPriceHt: 3375,
      tvaRate: 19,
    },
    {
      inventoryItemId: '',
      description: '[518] Armement hors coin piton sur poteaux art. 505 à 508 (%)',
      quantity: 21175,
      unitPriceHt: 0.2,
      tvaRate: 19,
    },
    {
      inventoryItemId: '',
      description: '[656] Dépose poteaux simple de 5,50 m et 6,25 m (U)',
      quantity: 5,
      unitPriceHt: 2782,
      tvaRate: 19,
    },
    {
      inventoryItemId: '',
      description: '[678] Dépose poteaux simple de 7,00 m et 8,00 m (U)',
      quantity: 2,
      unitPriceHt: 3645,
      tvaRate: 19,
    },
    {
      inventoryItemId: '',
      description: '[802] Percement et scellement de trous dans maçonnerie quelconque (U)',
      quantity: 230,
      unitPriceHt: 434,
      tvaRate: 19,
    },
    {
      inventoryItemId: '',
      description: '[803] Percement de trous pour passage de câble dans béton et dalles (U)',
      quantity: 2,
      unitPriceHt: 407,
      tvaRate: 19,
    },
    {
      inventoryItemId: '',
      description: '[805] Fixation et fourniture des gaines métalliques sur façade et poteau (U)',
      quantity: 45,
      unitPriceHt: 868,
      tvaRate: 19,
    },
    {
      inventoryItemId: '',
      description: '[807] Fourniture et pose de tuyaux PVC 32mm sur façade (ML)',
      quantity: 80,
      unitPriceHt: 100,
      tvaRate: 19,
    },
    {
      inventoryItemId: '',
      description: '[8800] Nettoyage des chambres (M³)',
      quantity: 1,
      unitPriceHt: 3000,
      tvaRate: 19,
    },
    {
      inventoryItemId: '',
      description: '[8810] Utilisation du motopompe (H)',
      quantity: 0.5,
      unitPriceHt: 600,
      tvaRate: 19,
    },
    {
      inventoryItemId: '',
      description: '[8821] Réparation des casses y compris fourniture de tous matériels (ML)',
      quantity: 56,
      unitPriceHt: 2000,
      tvaRate: 19,
    },
  ] satisfies InvoiceLineDraft[],
};

export const EXTRACTED_PAPERWORK: PaperworkInput[] = [
  {
    title: 'Contrat cadre Algérie Télécom — ODN Bekira Supérieur Constantine',
    category: 'contrats',
    reference: '138/SDFS/DAL/SA/2023',
    status: 'done',
    dueDate: '2023-11-05',
    documentUrl: '',
    notes:
      'Client: EPE/SPA ALGERIE TELECOM (RC 02B 0018083-00/16 · NIF 000 216 001 808 33716001). Projet: TRAVAUX DE DEVELOPPEMENT ODN OCC288-01 BEKIRA SUPERIEUR.',
  },
  {
    title: 'Ordre de Service (ODS) — Travaux ODN OCC288-01',
    category: 'contrats',
    reference: 'AT/DOT/008/SDTO/DRA/RU-ODN/2025',
    status: 'done',
    dueDate: '2025-04-09',
    documentUrl: '',
    notes: 'ODS émis le 09/04/2025 pour la DOT Constantine (Polygone CNE).',
  },
  {
    title: 'Bon de Commande Algérie Télécom — ODN Bekira Supérieur',
    category: 'contrats',
    reference: 'BC-2500961',
    status: 'done',
    dueDate: '2025-11-30',
    documentUrl: '',
    notes: 'Bon de commande N° 2500961 rattaché au contrat 138/SDFS/DAL/SA/2023.',
  },
];
