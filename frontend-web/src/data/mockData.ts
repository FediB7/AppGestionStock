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

export interface CreditOrderItem {
  productReference: string;
  productName: string;
  quantity: number;
  sellingPrice: number;
}

export interface CreditOrder {
  id: string;
  sourceOrderId?: string;
  reference: string;
  selectedAt: string;
  items: CreditOrderItem[];
  total: number;
  paidAmount?: number;
  remainingAmount?: number;
  payments?: CreditOrderPayment[];
}

export interface CreditOrderPayment {
  id: string;
  amount: number;
  paidAt: string;
}

export const availableCreditOrders: CreditOrder[] = [
  {
    id: "CMD-DEMO-001",
    reference: "CMD-2026-001",
    selectedAt: "17 déc. 2026, 09:15",
    items: [
      { productReference: "FLT-HUILE-01", productName: "Filtre à huile", quantity: 2, sellingPrice: 45 },
      { productReference: "HUI-MOT-5W40", productName: "Huile moteur 5W40", quantity: 1, sellingPrice: 120 },
    ],
    total: 210,
  },
  {
    id: "CMD-DEMO-002",
    reference: "CMD-2026-002",
    selectedAt: "17 déc. 2026, 10:40",
    items: [
      { productReference: "PLQ-FREIN-AV", productName: "Plaquettes de frein avant", quantity: 1, sellingPrice: 180 },
      { productReference: "BOU-ALLUM-01", productName: "Bougie d'allumage", quantity: 4, sellingPrice: 35 },
    ],
    total: 320,
  },
  {
    id: "CMD-DEMO-003",
    reference: "CMD-2026-003",
    selectedAt: "17 déc. 2026, 11:20",
    items: [
      { productReference: "FLT-AIR-01", productName: "Filtre à air", quantity: 1, sellingPrice: 65 },
    ],
    total: 65,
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
  id: number | string;
  party: string;
  code: string;
  phone?: string;
  email?: string;
  reference: string;
  date: string;
  dueDate: string;
  total: number;
  paid: number;
  remaining: number;
  status: string;
  payments?: SupplierDebtPayment[];
}

export interface SupplierDebtPayment {
  id: string;
  amount: number;
  paidAt: string;
}

export const supplierDebts: DebtRecord[] = [];