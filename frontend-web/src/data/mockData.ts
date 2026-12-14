// ==========================================
// STOCKMANAGER - DONNEES TEMPORAIRES
// ==========================================

// ---------- DASHBOARD ----------

export const dashboardStats = [
  {
    title: "Produits enregistrés",
    value: "1 248",
    description: "+ 8,2 % · vs mois précédent",
  },
  {
    title: "Valeur du stock",
    value: "84 650 DT",
    description: "+ 4,6 % · vs mois précédent",
  },
  {
    title: "Stock faible",
    value: "18",
    description: "À réapprovisionner",
  },
  {
    title: "Rupture de stock",
    value: "06",
    description: "Action requise",
  },
];

export const stockActivity = [
  { month: "Jan", value: 42 },
  { month: "Fév", value: 56 },
  { month: "Mar", value: 48 },
  { month: "Avr", value: 75 },
  { month: "Mai", value: 62 },
  { month: "Juin", value: 88 },
  { month: "Juil", value: 70 },
  { month: "Aoû", value: 81 },
  { month: "Sep", value: 66 },
  { month: "Oct", value: 100 },
  { month: "Nov", value: 78 },
  { month: "Déc", value: 90 },
];

export const stockAlerts = [
  {
    name: "Cartouche HP 305",
    quantity: 0,
    status: "Rupture",
  },
  {
    name: "Papier A4 80g",
    quantity: 3,
    status: "Faible",
  },
  {
    name: "Clé USB 32 Go",
    quantity: 4,
    status: "Faible",
  },
  {
    name: "Souris sans fil",
    quantity: 5,
    status: "Faible",
  },
];

export const recentMovements = [
  {
    id: 1,
    product: "Imprimante Epson L3250",
    type: "Entrée",
    quantity: "+ 12 unités",
    date: "Aujourd'hui · 10:42",
    user: "Admin",
  },
  {
    id: 2,
    product: "Clavier Logitech K120",
    type: "Sortie",
    quantity: "− 3 unités",
    date: "Aujourd'hui · 09:18",
    user: "Admin",
  },
  {
    id: 3,
    product: "Papier A4 80g",
    type: "Entrée",
    quantity: "+ 20 unités",
    date: "Hier · 16:05",
    user: "Admin",
  },
];

// ---------- PRODUITS ----------

export interface Product {
  id: number;
  name: string;
  detail: string;
  reference: string;
  category: string;
  purchasePrice: number;
  salePrice: number;
  stock: number;
  status: string;
}

export const products: Product[] = [
  {
    id: 1,
    name: "Cartouche HP 305",
    detail: "Cartouche noire originale",
    reference: "HP-305-BK",
    category: "Informatique",
    purchasePrice: 35,
    salePrice: 48,
    stock: 0,
    status: "Rupture",
  },
  {
    id: 2,
    name: "Papier A4 80g",
    detail: "Ramette de 500 feuilles",
    reference: "PAP-A4-80",
    category: "Fournitures",
    purchasePrice: 8,
    salePrice: 11,
    stock: 3,
    status: "Faible",
  },
  {
    id: 3,
    name: "Clé USB 32 Go",
    detail: "USB 3.0",
    reference: "USB-32",
    category: "Informatique",
    purchasePrice: 15,
    salePrice: 22,
    stock: 4,
    status: "Faible",
  },
  {
    id: 4,
    name: "Souris sans fil",
    detail: "Souris optique Bluetooth",
    reference: "MOU-WL-01",
    category: "Informatique",
    purchasePrice: 18,
    salePrice: 28,
    stock: 5,
    status: "Faible",
  },
  {
    id: 5,
    name: "Clavier Logitech K120",
    detail: "Clavier USB AZERTY",
    reference: "LOG-K120",
    category: "Informatique",
    purchasePrice: 25,
    salePrice: 36,
    stock: 24,
    status: "Disponible",
  },
  {
    id: 6,
    name: "Imprimante Epson L3250",
    detail: "Imprimante multifonction",
    reference: "EPS-L3250",
    category: "Impression",
    purchasePrice: 420,
    salePrice: 490,
    stock: 12,
    status: "Disponible",
  },
];

// ---------- FACTURES ----------

export interface Invoice {
  id: number;
  reference: string;
  party: string;
  amount: string;
  date: string;
  status: string;
  type: string;
  source: string;
}

export const invoices: Invoice[] = [
  {
    id: 1,
    reference: "FAC-2026-0128",
    party: "STI Équipements",
    amount: "2 450,000 DT",
    date: "06 déc. 2026",
    status: "Payée",
    type: "Facture fournisseur",
    source: "Scannée",
  },
  {
    id: 2,
    reference: "FAC-2026-0126",
    party: "SOTUVER Distribution",
    amount: "1 320,500 DT",
    date: "04 déc. 2026",
    status: "Partiellement payée",
    type: "Facture fournisseur",
    source: "Scannée",
  },
  {
    id: 3,
    reference: "FAC-2026-0124",
    party: "Tunisian Office Supply",
    amount: "560,000 DT",
    date: "02 déc. 2026",
    status: "En attente",
    type: "Facture fournisseur",
    source: "Scannée",
  },
  {
    id: 4,
    reference: "FAC-2026-0127",
    party: "Ahmed Ben Salah",
    amount: "780,000 DT",
    date: "05 déc. 2026",
    status: "Payée",
    type: "Facture client",
    source: "Ajout manuel",
  },
  {
    id: 5,
    reference: "FAC-2026-0125",
    party: "Mariem Trabelsi",
    amount: "1 050,000 DT",
    date: "03 déc. 2026",
    status: "En attente",
    type: "Facture client",
    source: "Ajout manuel",
  },
  {
    id: 6,
    reference: "FAC-2026-0123",
    party: "Yassine Gharbi",
    amount: "340,000 DT",
    date: "01 déc. 2026",
    status: "Payée",
    type: "Facture client",
    source: "Ajout manuel",
  },
];

// ---------- DETTES CLIENTS ET FOURNISSEURS ----------

export interface DebtRecord {
  id: number;
  party: string;
  code: string;
  reference: string;
  date: string;
  dueDate: string;
  total: number;
  paid: number;
  remaining: number;
  status: string;
}

export const clientDebts: DebtRecord[] = [
  {
    id: 1,
    party: "Ahmed Ben Salah",
    code: "CL-001",
    reference: "FAC-2026-0127",
    date: "05 déc. 2026",
    dueDate: "20 déc. 2026",
    total: 780,
    paid: 500,
    remaining: 280,
    status: "Partiellement payée",
  },
  {
    id: 2,
    party: "Mariem Trabelsi",
    code: "CL-002",
    reference: "FAC-2026-0125",
    date: "03 déc. 2026",
    dueDate: "18 déc. 2026",
    total: 1050,
    paid: 0,
    remaining: 1050,
    status: "En attente",
  },
  {
    id: 3,
    party: "Yassine Gharbi",
    code: "CL-003",
    reference: "FAC-2026-0123",
    date: "01 déc. 2026",
    dueDate: "15 déc. 2026",
    total: 340,
    paid: 340,
    remaining: 0,
    status: "Payée",
  },
  {
    id: 4,
    party: "Sonia Khelifi",
    code: "CL-004",
    reference: "FAC-2026-0119",
    date: "28 nov. 2026",
    dueDate: "12 déc. 2026",
    total: 1250,
    paid: 700,
    remaining: 550,
    status: "Partiellement payée",
  },
  {
    id: 5,
    party: "Walid Ben Amor",
    code: "CL-005",
    reference: "FAC-2026-0118",
    date: "25 nov. 2026",
    dueDate: "10 déc. 2026",
    total: 620,
    paid: 0,
    remaining: 620,
    status: "En attente",
  },
];

export const supplierDebts: DebtRecord[] = [
  {
    id: 1,
    party: "STI Équipements",
    code: "FR-001",
    reference: "FAC-2026-0128",
    date: "06 déc. 2026",
    dueDate: "21 déc. 2026",
    total: 2450,
    paid: 2450,
    remaining: 0,
    status: "Payée",
  },
  {
    id: 2,
    party: "SOTUVER Distribution",
    code: "FR-002",
    reference: "FAC-2026-0126",
    date: "04 déc. 2026",
    dueDate: "19 déc. 2026",
    total: 1320.5,
    paid: 700,
    remaining: 620.5,
    status: "Partiellement payée",
  },
  {
    id: 3,
    party: "Tunisian Office Supply",
    code: "FR-003",
    reference: "FAC-2026-0124",
    date: "02 déc. 2026",
    dueDate: "17 déc. 2026",
    total: 560,
    paid: 0,
    remaining: 560,
    status: "En attente",
  },
  {
    id: 4,
    party: "Techno Services",
    code: "FR-004",
    reference: "FAC-2026-0120",
    date: "29 nov. 2026",
    dueDate: "14 déc. 2026",
    total: 1840,
    paid: 1000,
    remaining: 840,
    status: "Partiellement payée",
  },
  {
    id: 5,
    party: "Maghreb Informatique",
    code: "FR-005",
    reference: "FAC-2026-0117",
    date: "24 nov. 2026",
    dueDate: "09 déc. 2026",
    total: 980,
    paid: 0,
    remaining: 980,
    status: "En attente",
  },
];