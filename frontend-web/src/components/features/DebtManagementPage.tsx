import { useEffect, useMemo, useState, type FormEvent, type ReactNode } from "react";
import axios from "axios";

import {
  Search,
  Download,
  Plus,
  Pencil,
  Trash2,
  X,
  CheckCircle2,
  Mail,
  MessageCircle,
} from "lucide-react";

import PageHeader from "../ui/PageHeader";
import StatCard from "../ui/StatCard";
import StatusBadge from "../ui/StatusBadge";

import {
  availableCreditOrders,
  type CreditOrder,
  type CreditOrderItem,
  type CreditOrderPayment,
  type DebtRecord,
} from "../../data/mockData";
import {
  assignCreditOrder,
  createCreditCustomer,
  deleteCreditCustomer,
  listCreditCustomers,
  returnCreditOrderItem,
  updateCreditCustomer,
  type CreditCustomerInput,
} from "../../services/customerService";
import {
  createSupplierDebt,
  deleteSupplierDebt as deleteSupplierDebtRequest,
  listSupplierDebts,
} from "../../services/supplierService";
import { collectCustomerDebt, paySupplierDebt } from "../../services/paymentService";
interface CreditCustomer {
  id: string;
  customerNumber: string;
  lastName: string;
  firstName: string;
  phone: string;
  cin: string;
  grayCardNumber: string;
  plateBefore: string;
  plateAfter: string;
}

const customerStorageKey = "credit-customers";
const assignedOrdersStorageKey = "client-credit-assigned-orders";
const emptyCustomerForm = {
  lastName: "",
  firstName: "",
  phone: "",
  cin: "",
  grayCardNumber: "",
  plateBefore: "",
  plateAfter: "",
};

function formatCustomerNumber(number: number) {
  return `CL-${String(number).padStart(4, "0")}`;
}

function readCustomers(): CreditCustomer[] {
  const savedCustomers = localStorage.getItem(customerStorageKey);
  if (!savedCustomers) return [];

  const parsed = JSON.parse(savedCustomers) as Array<
    Omit<CreditCustomer, "customerNumber"> & { customerNumber?: string }
  >;
  const usedNumbers = new Set(
    parsed.flatMap((customer) =>
      customer.customerNumber ? [customer.customerNumber] : [],
    ),
  );
  let nextNumber = 1;

  return parsed.map((customer) => {
    if (customer.customerNumber) {
      return { ...customer, customerNumber: customer.customerNumber };
    }
    while (usedNumbers.has(formatCustomerNumber(nextNumber))) nextNumber += 1;
    const customerNumber = formatCustomerNumber(nextNumber);
    usedNumbers.add(customerNumber);
    nextNumber += 1;
    return { ...customer, customerNumber };
  });
}

function getLatestPayment(orders: CreditOrder[]): CreditOrderPayment | undefined {
  return orders
    .flatMap((order) => order.payments || [])
    .reduce<CreditOrderPayment | undefined>((latest, payment) => {
      if (!latest) return payment;
      const currentTime = Date.parse(payment.paidAt);
      const latestTime = Date.parse(latest.paidAt);
      return Number.isFinite(currentTime) &&
        (!Number.isFinite(latestTime) || currentTime > latestTime)
        ? payment
        : latest;
    }, undefined);
}

function getCustomerPaymentStatus(orders: CreditOrder[]) {
  const total = orders.reduce((sum, order) => sum + order.total, 0);
  const paid = orders.reduce((sum, order) => sum + (order.paidAmount ?? 0), 0);
  const remaining = orders.reduce(
    (sum, order) => sum + (order.remainingAmount ?? order.total),
    0,
  );

  if (total > 0 && remaining <= 0) return "Payé";
  if (paid > 0) return "En cours de paiement";
  return "Non payé";
}

function formatPaymentDate(date: string) {
  const parsedDate = new Date(date);
  return Number.isNaN(parsedDate.getTime())
    ? date
    : parsedDate.toLocaleString("fr-TN");
}

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (character) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  })[character] || character);
}

function getWhatsAppUrl(phone: string, reference: string) {
  let number = phone.replace(/[^\d+]/g, "").replace("+", "");
  if (number.startsWith("0")) number = `216${number.slice(1)}`;
  return `https://wa.me/${number}?text=${encodeURIComponent(
    `Bonjour, concernant la facture ${reference}.`,
  )}`;
}

function getApiErrorMessage(error: unknown, fallback: string) {
  if (axios.isAxiosError<{ error?: string }>(error)) {
    return error.response?.data?.error || error.message || fallback;
  }
  return error instanceof Error ? error.message : fallback;
}

interface DebtManagementPageProps {
  kind: "client" | "supplier";

  records: DebtRecord[];

  summary: {
    total: number;
    paid: number;
    remaining: number;
    count: number;
  };
}

export default function DebtManagementPage({
  kind,
  records,
}: DebtManagementPageProps) {

  const isClient = kind === "client";

  const title = isClient
    ? "Dettes clients"
    : "Dettes fournisseurs";

  const partyTitle = isClient
    ? "CLIENT"
    : "FOURNISSEUR";

  // Recherche
  const [search, setSearch] = useState("");

  // Filtre de statut
  const [status, setStatus] = useState("Tous");
  const supplierStorageKey = "supplier-debts";
  const [supplierRecords, setSupplierRecords] = useState<DebtRecord[]>(() => {
    if (isClient) return [];
    try {
      const saved = localStorage.getItem(supplierStorageKey);
      if (!saved) return records;
      const parsed = JSON.parse(saved) as DebtRecord[];
      const demoReferences = new Set([
        "FAC-2026-0128",
        "FAC-2026-0126",
        "FAC-2026-0124",
        "FAC-2026-0120",
        "FAC-2026-0117",
      ]);
      return parsed.filter((record) => !demoReferences.has(record.reference));
    } catch (error) {
      console.error("Impossible de charger les dettes fournisseurs.", error);
      return records;
    }
  });
  const [dataLoading, setDataLoading] = useState(true);
  const [dataError, setDataError] = useState("");
  const [supplierPayment, setSupplierPayment] = useState<DebtRecord | null>(null);
  const [supplierPaymentAmount, setSupplierPaymentAmount] = useState("");
  const [supplierPaymentError, setSupplierPaymentError] = useState("");
  const [supplierDetails, setSupplierDetails] = useState<DebtRecord | null>(null);
  const [supplierInvoiceFormOpen, setSupplierInvoiceFormOpen] = useState(false);
  const [supplierInvoiceForm, setSupplierInvoiceForm] = useState({
    party: "",
    code: "",
    phone: "",
    email: "",
    reference: "",
    date: "",
    dueDate: "",
    total: "",
  });
  const [supplierInvoiceError, setSupplierInvoiceError] = useState("");
  const [customers, setCustomers] = useState<CreditCustomer[]>(() => {
    if (!isClient) return [];
    return readCustomers();
  });
  const [customerFormOpen, setCustomerFormOpen] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState<CreditCustomer | null>(null);
  const [customerForm, setCustomerForm] = useState(emptyCustomerForm);
  const [customerError, setCustomerError] = useState("");
  const [orderState, setOrderState] = useState(() => {
    try {
      const savedOrders = isClient
        ? localStorage.getItem(assignedOrdersStorageKey)
        : null;
      return {
        assignedOrders: savedOrders
          ? JSON.parse(savedOrders) as Record<string, CreditOrder[]>
          : {},
        error: "",
      };
    } catch (error) {
      console.error("Impossible de charger les commandes affectées.", error);
      return {
        assignedOrders: {} as Record<string, CreditOrder[]>,
        error: "Impossible de charger les commandes affectées.",
      };
    }
  });
  const assignedOrders = orderState.assignedOrders;
  const orderError = orderState.error;
  const [assigningCustomer, setAssigningCustomer] = useState<CreditCustomer | null>(null);
  const [viewingOrdersCustomer, setViewingOrdersCustomer] = useState<CreditCustomer | null>(null);
  const [payingOrder, setPayingOrder] = useState<{
    customer: CreditCustomer;
    order: CreditOrder;
  } | null>(null);
  const [paymentAmount, setPaymentAmount] = useState("");
  const [paymentError, setPaymentError] = useState("");

  useEffect(() => {
    let active = true;
    setDataLoading(true);
    setDataError("");

    const loadDebts = async () => {
      try {
        if (isClient) {
          const backendCustomers = await listCreditCustomers();
          if (!active) return;
          setCustomers(backendCustomers);
          setOrderState({
            assignedOrders: Object.fromEntries(
              backendCustomers.map((customer) => [customer.id, customer.orders || []]),
            ),
            error: "",
          });
        } else {
          const backendRecords = await listSupplierDebts();
          if (!active) return;
          setSupplierRecords(backendRecords);
        }
      } catch (error) {
        if (!active) return;
        console.error("Impossible de charger les dettes depuis le serveur.", error);
        setDataError(getApiErrorMessage(
          error,
          "Impossible de charger les données. Vérifiez que le backend est démarré.",
        ));
      } finally {
        if (active) setDataLoading(false);
      }
    };

    void loadDebts();
    return () => {
      active = false;
    };
  }, [isClient]);

  // Filtrage temporaire
  const filteredRecords = useMemo(() => {

    return supplierRecords.filter((record) => {

      const matchesSearch =
        `${record.party} ${record.reference} ${record.code}`
          .toLowerCase()
          .includes(search.toLowerCase());

      const matchesStatus =
        status === "Tous" || record.status === status;

      return matchesSearch && matchesStatus;

    });

  }, [supplierRecords, search, status]);

  const filteredCustomers = useMemo(() => {
    const query = search.trim().toLowerCase();
    return customers.filter((customer) => {
      const matchesSearch =
        `${customer.lastName} ${customer.firstName} ${customer.phone} ${customer.cin} ${customer.grayCardNumber || ""} ${customer.plateBefore} TN ${customer.plateAfter}`
        .toLowerCase()
        .includes(query);
      const customerStatus = getCustomerPaymentStatus(assignedOrders[customer.id] || []);
      const matchesStatus = status === "Tous" || status === customerStatus;
      return matchesSearch && matchesStatus;
    });
  }, [assignedOrders, customers, search, status]);

  const openNewCustomerForm = () => {
    setEditingCustomer(null);
    setCustomerForm(emptyCustomerForm);
    setCustomerError("");
    setCustomerFormOpen(true);
  };

  const openEditCustomerForm = (customer: CreditCustomer) => {
    setEditingCustomer(customer);
    setCustomerForm({
      lastName: customer.lastName,
      firstName: customer.firstName,
      phone: customer.phone,
      cin: customer.cin || "",
      grayCardNumber: customer.grayCardNumber || "",
      plateBefore: customer.plateBefore,
      plateAfter: customer.plateAfter,
    });
    setCustomerError("");
    setCustomerFormOpen(true);
  };

  const submitCustomerForm = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const normalized = {
      lastName: customerForm.lastName.trim(),
      firstName: customerForm.firstName.trim(),
      phone: customerForm.phone.trim(),
      cin: customerForm.cin.trim(),
      grayCardNumber: customerForm.grayCardNumber.trim(),
      plateBefore: customerForm.plateBefore.trim(),
      plateAfter: customerForm.plateAfter.trim(),
    };

    if (!Object.values(normalized).every(Boolean)) {
      setCustomerError("Veuillez remplir tous les champs.");
      return;
    }

    try {
      const input: CreditCustomerInput = normalized;
      const savedCustomer = editingCustomer
        ? await updateCreditCustomer(editingCustomer.id, input)
        : await createCreditCustomer(input);
      setCustomers((current) => editingCustomer
        ? current.map((customer) => customer.id === savedCustomer.id ? savedCustomer : customer)
        : [...current, savedCustomer]);
      setOrderState((current) => ({
        ...current,
        assignedOrders: {
          ...current.assignedOrders,
          [savedCustomer.id]: savedCustomer.orders || [],
        },
        error: "",
      }));
      setCustomerError("");
      setCustomerFormOpen(false);
    } catch (error) {
      console.error("Impossible d'enregistrer le carnet client.", error);
      setCustomerError(getApiErrorMessage(error, "Impossible d'enregistrer le carnet client."));
    }
  };

  const deleteCustomer = async (customer: CreditCustomer) => {
    const customerOrders = assignedOrders[customer.id] || [];
    const remainingDebt = customerOrders.reduce(
      (total, order) => total + (order.remainingAmount ?? order.total),
      0,
    );
    if (remainingDebt > 0) {
      setOrderState((current) => ({
        ...current,
        error: `Impossible de supprimer ce carnet : il reste ${formatAmount(remainingDebt)} à payer.`,
      }));
      return;
    }

    const relatedDataMessage = customerOrders.length > 0
      ? `\n\nCette suppression effacera aussi ${customerOrders.length} commande(s) et leur historique de paiements.`
      : "";
    if (!window.confirm(`Supprimer le carnet de ${customer.firstName} ${customer.lastName} ?${relatedDataMessage}`)) return;

    try {
      await deleteCreditCustomer(customer.id);
      setCustomers((current) => current.filter((item) => item.id !== customer.id));
      setOrderState((current) => {
        const nextAssignedOrders = { ...current.assignedOrders };
        delete nextAssignedOrders[customer.id];
        return { assignedOrders: nextAssignedOrders, error: "" };
      });
      setCustomerError("");
    } catch (error) {
      console.error("Impossible de supprimer le carnet client et ses données liées.", error);
      setOrderState((current) => ({
        ...current,
        error: getApiErrorMessage(error, "La suppression du carnet a échoué."),
      }));
    }
  };

  const updateAssignedOrder = (customerId: string, updatedOrder: CreditOrder) => {
    setOrderState((current) => ({
      assignedOrders: {
        ...current.assignedOrders,
        [customerId]: (current.assignedOrders[customerId] || []).some(
          (order) => order.id === updatedOrder.id,
        )
          ? current.assignedOrders[customerId].map((order) =>
              order.id === updatedOrder.id ? updatedOrder : order,
            )
          : [...(current.assignedOrders[customerId] || []), updatedOrder],
      },
      error: "",
    }));
  };

  const activeCustomerOrders = customers.flatMap(
    (customer) => assignedOrders[customer.id] || [],
  );
  const assignedOrderIds = new Set(activeCustomerOrders.map((order) => order.sourceOrderId || order.id));
  const availableOrders = availableCreditOrders.filter(
    (order) => !assignedOrderIds.has(order.id),
  );
  const assignedOrderCount = activeCustomerOrders.length;
  const clientDebtTotal = activeCustomerOrders.reduce(
    (total, order) => total + order.total,
    0,
  );
  const clientPaidTotal = activeCustomerOrders.reduce(
    (total, order) => total + (order.paidAmount ?? 0),
    0,
  );
  const clientRemainingTotal = activeCustomerOrders.reduce(
    (total, order) => total + (order.remainingAmount ?? order.total),
    0,
  );

  const assignOrder = async (customer: CreditCustomer, order: CreditOrder) => {
    if (assignedOrderIds.has(order.id)) {
      setOrderState((current) => ({
        ...current,
        error: "Cette commande est déjà affectée à un client.",
      }));
      return;
    }
    try {
      const assignedOrder = await assignCreditOrder(customer.id, order);
      updateAssignedOrder(customer.id, assignedOrder);
      setAssigningCustomer(null);
    } catch (error) {
      console.error("Impossible d'affecter la commande au carnet client.", error);
      setOrderState((current) => ({
        ...current,
        error: getApiErrorMessage(error, "Impossible d'affecter la commande."),
      }));
    }
  };

  const submitOrderPayment = async () => {
    if (!payingOrder) return;
    const amount = Number(paymentAmount);
    const remaining = payingOrder.order.remainingAmount ?? payingOrder.order.total;
    if (!Number.isFinite(amount) || amount <= 0 || amount > remaining) {
      setPaymentError(`Saisissez un montant supérieur à 0 et inférieur ou égal à ${formatAmount(remaining)}.`);
      return;
    }

    try {
      const updatedOrder = await collectCustomerDebt(
        payingOrder.customer.id,
        payingOrder.order.id,
        amount,
      );
      updateAssignedOrder(payingOrder.customer.id, updatedOrder);
      setPayingOrder(null);
      setPaymentAmount("");
      setPaymentError("");
    } catch (error) {
      console.error("Impossible d'enregistrer le paiement client.", error);
      setPaymentError(getApiErrorMessage(error, "Impossible d'enregistrer le paiement."));
    }
  };

  const returnOrderItem = (
    customer: CreditCustomer,
    order: CreditOrder,
    item: CreditOrderItem,
  ) => {
    const returnedAmount = item.quantity * item.sellingPrice;
    if (!window.confirm(
      `Retourner les ${item.quantity} unité(s) de « ${item.productName} » ? Le total sera diminué de ${formatAmount(returnedAmount)}. Les paiements déjà enregistrés seront conservés.`,
    )) return;

    void returnCreditOrderItem(customer.id, order.id, item.productReference)
      .then((updatedOrder) => updateAssignedOrder(customer.id, updatedOrder))
      .catch((error: unknown) => {
        console.error("Impossible d'enregistrer le retour du produit.", error);
        setOrderState((current) => ({
          ...current,
          error: getApiErrorMessage(error, "Impossible d'enregistrer le retour du produit."),
        }));
      });
  };

  const formatAmount = (amount: number) =>
    `${amount.toLocaleString("fr-TN", {
      minimumFractionDigits: 0,
      maximumFractionDigits: 3,
    })} DT`;

  const supplierTotal = supplierRecords.reduce((total, record) => total + record.total, 0);
  const supplierPaid = supplierRecords.reduce((total, record) => total + record.paid, 0);
  const supplierRemaining = supplierRecords.reduce((total, record) => total + record.remaining, 0);

  const openSupplierInvoiceForm = () => {
    setSupplierInvoiceForm({
      party: "",
      code: "",
      phone: "",
      email: "",
      reference: "",
      date: "",
      dueDate: "",
      total: "",
    });
    setSupplierInvoiceError("");
    setSupplierInvoiceFormOpen(true);
  };

  const submitSupplierInvoice = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const party = supplierInvoiceForm.party.trim();
    const code = supplierInvoiceForm.code.trim();
    const phone = supplierInvoiceForm.phone.trim();
    const email = supplierInvoiceForm.email.trim();
    const reference = supplierInvoiceForm.reference.trim();
    const total = Number(supplierInvoiceForm.total);
    if (!party || !code || !phone || !email || !reference || !supplierInvoiceForm.date || !supplierInvoiceForm.dueDate) {
      setSupplierInvoiceError("Veuillez remplir tous les champs obligatoires.");
      return;
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
      setSupplierInvoiceError("Saisissez une adresse email valide.");
      return;
    }
    if (!Number.isFinite(total) || total <= 0) {
      setSupplierInvoiceError("Saisissez un montant total valide.");
      return;
    }
    try {
      const created = await createSupplierDebt({
        party,
        code,
        phone,
        email,
        reference,
        date: supplierInvoiceForm.date,
        dueDate: supplierInvoiceForm.dueDate,
        total: Number(total.toFixed(3)),
      });
      setSupplierRecords((current) => [created, ...current]);
      setSupplierInvoiceError("");
      setSupplierInvoiceFormOpen(false);
    } catch (error) {
      console.error("Impossible d'enregistrer la facture fournisseur.", error);
      setSupplierInvoiceError(getApiErrorMessage(error, "Impossible d'enregistrer la facture fournisseur."));
    }
  };

  const openSupplierPayment = (record: DebtRecord) => {
    setSupplierPayment(record);
    setSupplierPaymentAmount("");
    setSupplierPaymentError("");
  };

  const deleteSupplierDebt = async (record: DebtRecord) => {
    if (record.remaining > 0) {
      setSupplierPaymentError(
        `Impossible de supprimer cette dette : il reste ${formatAmount(record.remaining)} à payer.`,
      );
      return;
    }
    if (!window.confirm(
      `Supprimer définitivement la dette ${record.reference} de ${record.party} ?\n\nCette facture et son historique de paiements seront supprimés.`,
    )) return;

    try {
      await deleteSupplierDebtRequest(record.id);
      setSupplierRecords((current) => current.filter((item) => item.id !== record.id));
      setSupplierPaymentError("");
    } catch (error) {
      console.error("Impossible de supprimer la facture fournisseur.", error);
      setSupplierPaymentError(getApiErrorMessage(error, "Impossible de supprimer la facture fournisseur."));
    }
  };

  const submitSupplierPayment = async () => {
    if (!supplierPayment) return;
    const amount = Number(supplierPaymentAmount);
    if (!Number.isFinite(amount) || amount <= 0 || amount > supplierPayment.remaining) {
      setSupplierPaymentError(
        `Saisissez un montant supérieur à 0 et inférieur ou égal à ${formatAmount(supplierPayment.remaining)}.`,
      );
      return;
    }

    try {
      const updated = await paySupplierDebt(supplierPayment.id, amount);
      setSupplierRecords((current) => current.map((record) =>
        record.id === updated.id ? updated : record,
      ));
      setSupplierPayment(null);
      setSupplierPaymentAmount("");
      setSupplierPaymentError("");
    } catch (error) {
      console.error("Impossible d'enregistrer le paiement fournisseur.", error);
      setSupplierPaymentError(getApiErrorMessage(error, "Impossible d'enregistrer le paiement fournisseur."));
    }
  };

  const exportSupplierDebts = () => {
    const exportTotal = filteredRecords.reduce((total, record) => total + record.total, 0);
    const exportPaid = filteredRecords.reduce((total, record) => total + record.paid, 0);
    const exportRemaining = filteredRecords.reduce((total, record) => total + record.remaining, 0);
    const rows = filteredRecords.map((record) => `
      <tr>
        <td>${escapeHtml(record.party)}<br><small>${escapeHtml(record.code)}</small></td>
        <td>${escapeHtml(record.reference)}</td>
        <td>${escapeHtml(record.date)}</td>
        <td>${escapeHtml(record.dueDate)}</td>
        <td class="amount">${escapeHtml(formatAmount(record.total))}</td>
        <td class="amount">${escapeHtml(formatAmount(record.paid))}</td>
        <td class="amount">${escapeHtml(formatAmount(record.remaining))}</td>
        <td>${escapeHtml(record.status)}</td>
      </tr>
    `).join("") || '<tr><td colspan="8" class="empty">Aucune dette fournisseur.</td></tr>';
    const printWindow = window.open("", "_blank");
    if (!printWindow) {
      setSupplierPaymentError("Autorisez les fenêtres pop-up pour exporter la liste.");
      return;
    }

    printWindow.document.open();
    printWindow.document.write(`<!doctype html>
      <html lang="fr">
        <head>
          <meta charset="utf-8">
          <title>Liste des dettes fournisseurs</title>
          <style>
            body { font-family: Arial, sans-serif; color: #1f2937; margin: 32px; }
            h1 { font-size: 22px; margin-bottom: 6px; }
            .date { color: #6b7280; font-size: 12px; margin-bottom: 24px; }
            table { width: 100%; border-collapse: collapse; font-size: 11px; }
            th, td { border: 1px solid #d1d5db; padding: 8px; text-align: left; }
            th { background: #f3f4f6; }
            .amount { text-align: right; font-weight: bold; }
            .empty { text-align: center; color: #6b7280; }
            tfoot td { background: #f9fafb; font-weight: bold; }
            @media print {
              body { margin: 12mm; }
              table { page-break-inside: auto; }
              tr { page-break-inside: avoid; page-break-after: auto; }
            }
          </style>
        </head>
        <body>
          <h1>Liste des dettes fournisseurs</h1>
          <p class="date">Éditée le ${escapeHtml(new Date().toLocaleString("fr-TN"))}</p>
          <table>
            <thead><tr><th>Fournisseur</th><th>Référence</th><th>Date</th><th>Échéance</th><th>Montant total</th><th>Montant payé</th><th>Reste à payer</th><th>Statut</th></tr></thead>
            <tbody>${rows}</tbody>
            <tfoot><tr><td colspan="4"><strong>Total</strong></td><td class="amount">${escapeHtml(formatAmount(exportTotal))}</td><td class="amount">${escapeHtml(formatAmount(exportPaid))}</td><td class="amount">${escapeHtml(formatAmount(exportRemaining))}</td><td></td></tr></tfoot>
          </table>
        </body>
      </html>`);
    printWindow.document.close();
    printWindow.focus();
    window.setTimeout(() => printWindow.print(), 250);
  };

  const exportCustomerCredits = () => {
    const customerBalances = customers.map((customer) => {
      const orders = assignedOrders[customer.id] || [];
      const remainingDebt = orders.reduce(
        (total, order) => total + (order.remainingAmount ?? order.total),
        0,
      );
      return {
        customer,
        remainingDebt,
        customerStatus: getCustomerPaymentStatus(orders),
      };
    });
    const totalRemainingDebt = customerBalances.reduce(
      (total, item) => total + item.remainingDebt,
      0,
    );
    const rows = customerBalances.length
      ? customerBalances.map(({ customer, remainingDebt, customerStatus }) => `
          <tr>
            <td>${escapeHtml(customer.customerNumber)}</td>
            <td>${escapeHtml(`${customer.firstName} ${customer.lastName}`)}</td>
            <td>${escapeHtml(customer.phone || "—")}</td>
            <td>${escapeHtml(customer.cin || "—")}</td>
            <td class="amount">${escapeHtml(formatAmount(remainingDebt))}</td>
            <td>${escapeHtml(customerStatus)}</td>
          </tr>
        `).join("")
      : '<tr><td colspan="6" class="empty">Aucun client enregistré.</td></tr>';
    const printWindow = window.open("", "_blank");

    if (!printWindow) {
      setOrderState((current) => ({
        ...current,
        error: "L’export a échoué. Autorisez les fenêtres pop-up puis réessayez.",
      }));
      return;
    }

    try {
      printWindow.document.open();
      printWindow.document.write(`<!doctype html>
        <html lang="fr">
          <head>
            <meta charset="utf-8">
            <title>Liste des crédits clients</title>
            <style>
              body { font-family: Arial, sans-serif; color: #1f2937; margin: 32px; }
              h1 { margin-bottom: 6px; font-size: 22px; }
              .date { margin: 0 0 24px; color: #6b7280; font-size: 12px; }
              table { width: 100%; border-collapse: collapse; font-size: 12px; }
              th, td { padding: 10px 8px; border: 1px solid #d1d5db; text-align: left; }
              th { background: #f3f4f6; }
              .amount { text-align: right; font-weight: bold; }
              tfoot td { font-weight: bold; background: #f9fafb; }
              .empty { text-align: center; color: #6b7280; }
              @media print { body { margin: 12mm; } }
            </style>
          </head>
          <body>
            <h1>Liste des crédits clients</h1>
            <p class="date">Éditée le ${escapeHtml(new Date().toLocaleString("fr-TN"))}</p>
            <table>
              <thead>
                <tr>
                  <th>ID client</th>
                  <th>Nom complet</th>
                  <th>Numéro</th>
                  <th>CIN</th>
                  <th>Crédit restant</th>
                  <th>Statut</th>
                </tr>
              </thead>
              <tbody>${rows}</tbody>
              <tfoot>
                <tr>
                  <td colspan="4">Total du crédit restant</td>
                  <td class="amount">${escapeHtml(formatAmount(totalRemainingDebt))}</td>
                  <td></td>
                </tr>
              </tfoot>
            </table>
          </body>
        </html>`);
      printWindow.document.close();
      printWindow.focus();
      window.setTimeout(() => printWindow.print(), 250);
      setOrderState((current) => ({ ...current, error: "" }));
    } catch (error) {
      console.error("Impossible de préparer l’export PDF des crédits clients.", error);
      printWindow.close();
      setOrderState((current) => ({
        ...current,
        error: "Impossible de préparer le document PDF des crédits clients.",
      }));
    }
  };

  // Formatage des montants
  return (
    <div className="space-y-6">

      {/* EN-TETE */}
      <PageHeader
        title={title}
        description={
          isClient
            ? "Suivez les créances clients, les paiements reçus et les montants restant à encaisser."
            : "Suivez les factures fournisseurs, les paiements effectués et les montants restant à régler."
        }
        actions={
          <>
            <button
              type="button"
              onClick={isClient ? exportCustomerCredits : exportSupplierDebts}
              className="inline-flex items-center justify-center gap-2 rounded-lg
                        border border-gray-200 bg-white px-4 py-3
                        text-sm font-medium text-brand
                        transition-all duration-200
                        hover:border-secondary hover:bg-lavender hover:text-secondary
                        active:scale-95 cursor-pointer"
            >
              <Download size={18} />
              <span>Exporter PDF</span>
            </button>

            <button
              type="button"
              onClick={isClient ? openNewCustomerForm : openSupplierInvoiceForm}
              className="inline-flex items-center justify-center gap-2 rounded-lg
                        bg-secondary px-4 py-2.5 text-sm font-medium text-white
                        transition-all duration-200
                        hover:bg-brand hover:shadow-md
                        active:scale-95 cursor-pointer"
            >
              <Plus size={15} />
              {isClient ? "Créer un carnet" : "Ajouter fournisseur"}
            </button>
          </>
        }
      />

      {/* STATISTIQUES */}
      <div className="grid grid-cols-1 gap-4 md:grid-cols-3">

        <StatCard
          title={isClient ? "Total des créances" : "Total des dettes"}
          value={formatAmount(isClient ? clientDebtTotal : supplierTotal)}
          description={
            isClient
              ? "Montant total dû par les clients"
              : "Montant total dû aux fournisseurs"
          }
          accent="text-secondary"
        />

        <StatCard
          title={isClient ? "Montant encaissé" : "Montant payé"}
          value={formatAmount(isClient ? clientPaidTotal : supplierPaid)}
          description="Paiements déjà enregistrés"
        />

        <StatCard
          title={isClient ? "Reste à encaisser" : "Reste à payer"}
          value={formatAmount(isClient ? clientRemainingTotal : supplierRemaining)}
          description="Montant restant"
          accent="text-amber-600"
        />

      </div>

      {/* RECHERCHE ET FILTRES */}
      <section
        className="flex flex-wrap items-center gap-3
                   rounded-2xl border border-gray-200
                   bg-white p-4"
      >

        <div
          className="flex min-w-[230px] flex-1 items-center gap-2
                     rounded-lg border border-gray-200 px-3 py-2.5"
        >
          <Search size={16} className="text-gray-400" />

          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={
              isClient
                ? "Rechercher un client..."
                : "Rechercher un fournisseur..."
            }
            className="w-full text-sm outline-none"
          />
        </div>

        <select
          value={status}
          onChange={(e) => setStatus(e.target.value)}
          className="rounded-lg border border-gray-200
                     bg-white px-3 py-2.5 text-sm"
        >
          <option value="Tous">Tous les statuts</option>
          {isClient ? (
            <>
              <option>Payé</option>
              <option>Non payé</option>
              <option>En cours de paiement</option>
            </>
          ) : (
            <>
              <option>Payée</option>
              <option>Partiellement payée</option>
              <option>En attente</option>
            </>
          )}
        </select>

        <button
          type="button"
          onClick={() => {
            setSearch("");
            setStatus("Tous");
          }}
          className="text-xs font-medium text-secondary"
        >
          Réinitialiser
        </button>

      </section>
      {dataLoading && (
        <p className="rounded-lg border border-blue-100 bg-blue-50 p-3 text-sm text-blue-700">
          Chargement des données depuis le serveur…
        </p>
      )}
      {dataError && (
        <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {dataError}
        </p>
      )}
      {orderError && <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">{orderError}</p>}
      {!isClient && supplierPaymentError && (
        <p role="alert" className="rounded-lg border border-red-200 bg-red-50 p-3 text-sm text-red-700">
          {supplierPaymentError}
        </p>
      )}
      {/* TABLEAU DES DETTES */}
      <section
        className="overflow-hidden rounded-2xl
                   border border-gray-200 bg-white"
      >

        <div className="flex items-center justify-between p-5">

          <div>
            <h2 className="font-bold text-brand">
              {isClient ? "Carnets clients" : "Liste des dettes fournisseurs"}
            </h2>

            <p className="mt-1 text-xs text-gray-500">
              {isClient ? "Créer et gérer les fiches clients." : "Suivi des règlements et des soldes."}
            </p>
          </div>

          <span className="rounded-full bg-lavender px-3 py-1
                           text-xs text-secondary">
            {isClient ? `${customers.length} clients · ${assignedOrderCount} commandes affectées` : `${supplierRecords.length} dettes`}
          </span>

        </div>

        <div className="overflow-x-auto">

          <table className={`w-full ${isClient ? "min-w-[1350px]" : "min-w-[1050px]"} text-left`}>

            <thead className="bg-gray-50 text-[10px] text-gray-500">

              {isClient ? (
                <tr>
                  <th className="px-4 py-4">ID CLIENT</th>
                  <th className="px-4 py-4">CLIENT</th>
                  <th className="px-4 py-4">NUMÉRO</th>
                  <th className="px-4 py-4">CIN</th>
                  <th className="px-4 py-4">DETTE RESTANTE</th>
                  <th className="px-4 py-4">DERNIER ENCAISSEMENT</th>
                  <th className="px-4 py-4">STATUT</th>
                  <th className="px-4 py-4">ACTIONS</th>
                </tr>
              ) : <tr>
                <th className="px-4 py-4">{partyTitle}</th>
                <th className="px-4 py-4">RÉFÉRENCE</th>
                <th className="px-4 py-4">DATE</th>
                <th className="px-4 py-4">ÉCHÉANCE</th>
                <th className="px-4 py-4">MONTANT TOTAL</th>
                <th className="px-4 py-4">MONTANT PAYÉ</th>
                <th className="px-4 py-4">RESTE À PAYER</th>
                <th className="px-4 py-4">STATUT</th>
                <th className="px-4 py-4">ACTIONS</th>
              </tr>}

            </thead>

            <tbody className="divide-y divide-gray-100">

              {isClient ? filteredCustomers.map((customer) => {
                const customerOrders = assignedOrders[customer.id] || [];
                const remainingDebt = customerOrders.reduce(
                  (total, order) => total + (order.remainingAmount ?? order.total),
                  0,
                );
                const latestPayment = getLatestPayment(customerOrders);
                return (
                <tr key={customer.id} className="text-xs">
                  <td className="px-4 py-4 font-semibold text-brand">{customer.customerNumber}</td>
                  <td className="px-4 py-4 text-brand">{customer.firstName} {customer.lastName}</td>
                  <td className="px-4 py-4 text-brand">{customer.phone || "—"}</td>
                  <td className="px-4 py-4 text-brand">{customer.cin || "—"}</td>
                  <td className="px-4 py-4 font-semibold text-amber-700">{formatAmount(remainingDebt)}</td>
                  <td className="px-4 py-4 text-brand">
                    {latestPayment ? (
                      <>
                        <p>{formatPaymentDate(latestPayment.paidAt)}</p>
                        <p className="mt-1 text-[10px] text-gray-500">{formatAmount(latestPayment.amount)}</p>
                      </>
                    ) : "—"}
                  </td>
                  <td className="px-4 py-4">
                    <StatusBadge status={getCustomerPaymentStatus(customerOrders)} />
                  </td>
                  <td className="px-4 py-4">
                    <div className="flex gap-2">
                      <button
                        type="button"
                        onClick={() => setViewingOrdersCustomer(customer)}
                        className="whitespace-nowrap rounded-lg border border-gray-200 px-3 py-2 text-xs text-brand"
                      >
                        Commandes ({customerOrders.length})
                      </button>
                      <button
                        type="button"
                        disabled={availableOrders.length === 0}
                        onClick={() => {
                          setOrderState((current) => ({ ...current, error: "" }));
                          setAssigningCustomer(customer);
                        }}
                        className="whitespace-nowrap rounded-lg border border-secondary px-3 py-2 text-xs text-secondary disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        Affecter commande
                      </button>
                      <button
                        type="button"
                        aria-label={`Modifier ${customer.firstName} ${customer.lastName}`}
                        onClick={() => openEditCustomerForm(customer)}
                        className="rounded-lg border border-gray-200 p-2 text-secondary hover:bg-lavender"
                      >
                        <Pencil size={14} />
                      </button>
                      <button
                        type="button"
                        aria-label={`Supprimer ${customer.firstName} ${customer.lastName}`}
                        onClick={() => deleteCustomer(customer)}
                        className="rounded-lg border border-red-200 p-2 text-red-600 hover:bg-red-50"
                      >
                        <Trash2 size={14} />
                      </button>
                    </div>
                  </td>
                </tr>
                );
              }) : filteredRecords.map((record) => (

                <tr key={record.id} className="text-xs">

                  <td className="px-4 py-4">
                    <p className="font-semibold text-brand">
                      {record.party}
                    </p>

                    <p className="mt-1 text-[10px] text-gray-400">
                      {record.code}
                    </p>
                  </td>

                  <td className="px-4 py-4 text-brand">
                    {record.reference}
                  </td>

                  <td className="px-4 py-4 text-gray-500">
                    {record.date}
                  </td>

                  <td className="px-4 py-4 text-gray-500">
                    {record.dueDate}
                  </td>

                  <td className="px-4 py-4 font-medium text-brand">
                    {formatAmount(record.total)}
                  </td>

                  <td className="px-4 py-4 text-brand">
                    {formatAmount(record.paid)}
                  </td>

                  <td className="px-4 py-4 font-semibold text-brand">
                    {formatAmount(record.remaining)}
                  </td>

                  <td className="px-4 py-4">
                    <StatusBadge status={record.status} />
                  </td>

                  <td className="px-4 py-4">
                    <div className="flex gap-2">

                      <button
                        type="button"
                        onClick={() => setSupplierDetails(record)}
                        className="inline-flex items-center justify-center gap-2 rounded-lg
                        border border-gray-200 bg-white px-3 py-2
                        text-sm font-medium text-brand
                        transition-all duration-200
                        hover:border-secondary hover:bg-lavender hover:text-secondary
                        active:scale-95 cursor-pointer"
                      >
                        Détails
                      </button>

                      <button
                        type="button"
                        disabled={record.remaining <= 0}
                        onClick={() => openSupplierPayment(record)}
                        className="inline-flex items-center justify-center gap-2 rounded-lg
                        border border-secondary bg-white px-3 py-2
                        text-sm font-medium text-secondary
                        transition-all duration-200
                        hover:bg-soft-blue hover:text-brand
                        active:scale-95 cursor-pointer disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        Paiement
                      </button>
                      {record.email && (
                        <a
                          href={`mailto:${record.email}?subject=${encodeURIComponent(`Facture fournisseur ${record.reference}`)}`}
                          aria-label={`Contacter ${record.party} par email`}
                          title="Contacter par email"
                          className="inline-flex items-center justify-center rounded-lg border border-blue-200 p-2 text-blue-600 hover:bg-blue-50"
                        >
                          <Mail size={15} />
                        </a>
                      )}
                      {record.phone && (
                        <a
                          href={getWhatsAppUrl(record.phone, record.reference)}
                          target="_blank"
                          rel="noreferrer"
                          aria-label={`Contacter ${record.party} sur WhatsApp`}
                          title="Contacter sur WhatsApp"
                          className="inline-flex items-center justify-center rounded-lg border border-emerald-200 p-2 text-emerald-600 hover:bg-emerald-50"
                        >
                          <MessageCircle size={15} />
                        </a>
                      )}
                      <button
                        type="button"
                        disabled={record.remaining > 0}
                        onClick={() => deleteSupplierDebt(record)}
                        aria-label={`Supprimer la dette ${record.reference}`}
                        title={record.remaining > 0
                          ? "Suppression disponible après paiement complet"
                          : "Supprimer la dette"}
                        className="inline-flex items-center justify-center rounded-lg border border-red-200 p-2 text-red-600 hover:bg-red-50 disabled:cursor-not-allowed disabled:opacity-40"
                      >
                        <Trash2 size={15} />
                      </button>

                    </div>
                  </td>

                </tr>

              ))}

            </tbody>

          </table>

        </div>

        {(isClient ? filteredCustomers.length === 0 : filteredRecords.length === 0) && (
          <p className="p-8 text-center text-sm text-gray-500">
            {isClient ? (customers.length === 0 ? "Aucun carnet client. Cliquez sur « Créer un carnet » pour commencer." : "Aucun client trouvé.") : "Aucune dette trouvée."}
          </p>
        )}

      </section>

      {supplierInvoiceFormOpen && !isClient && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-brand/30 p-4">
          <form onSubmit={submitSupplierInvoice} className="w-full max-w-2xl rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between">
              <div>
                <h2 className="text-lg font-bold text-brand">Ajouter une facture fournisseur</h2>
                <p className="mt-1 text-xs text-gray-500">Renseignez la facture et joignez une copie.</p>
              </div>
              <button type="button" onClick={() => setSupplierInvoiceFormOpen(false)} aria-label="Fermer" className="rounded-lg border border-gray-200 p-2">
                <X size={16} />
              </button>
            </div>
            <div className="mt-5 grid gap-4 md:grid-cols-2">
              <label className="text-sm text-brand">
                Fournisseur *
                <input required value={supplierInvoiceForm.party} onChange={(event) => setSupplierInvoiceForm((current) => ({ ...current, party: event.target.value }))} className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2.5 outline-none focus:border-secondary" />
              </label>
              <label className="text-sm text-brand">
                Code fournisseur *
                <input required value={supplierInvoiceForm.code} onChange={(event) => setSupplierInvoiceForm((current) => ({ ...current, code: event.target.value }))} className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2.5 outline-none focus:border-secondary" />
              </label>
              <label className="text-sm text-brand">
                Numéro *
                <input required type="tel" value={supplierInvoiceForm.phone} onChange={(event) => setSupplierInvoiceForm((current) => ({ ...current, phone: event.target.value }))} className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2.5 outline-none focus:border-secondary" />
              </label>
              <label className="text-sm text-brand">
                Email *
                <input required type="email" value={supplierInvoiceForm.email} onChange={(event) => setSupplierInvoiceForm((current) => ({ ...current, email: event.target.value }))} className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2.5 outline-none focus:border-secondary" />
              </label>
              <label className="text-sm text-brand">
                Référence facture *
                <input required value={supplierInvoiceForm.reference} onChange={(event) => setSupplierInvoiceForm((current) => ({ ...current, reference: event.target.value }))} className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2.5 outline-none focus:border-secondary" />
              </label>
              <label className="text-sm text-brand">
                Montant total (DT) *
                <input required type="number" min="0.001" step="0.001" value={supplierInvoiceForm.total} onChange={(event) => setSupplierInvoiceForm((current) => ({ ...current, total: event.target.value }))} className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2.5 outline-none focus:border-secondary" />
              </label>
              <label className="text-sm text-brand">
                Date facture *
                <input required type="date" value={supplierInvoiceForm.date} onChange={(event) => setSupplierInvoiceForm((current) => ({ ...current, date: event.target.value }))} className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2.5 outline-none focus:border-secondary" />
              </label>
              <label className="text-sm text-brand">
                Date d'échéance *
                <input required type="date" value={supplierInvoiceForm.dueDate} onChange={(event) => setSupplierInvoiceForm((current) => ({ ...current, dueDate: event.target.value }))} className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2.5 outline-none focus:border-secondary" />
              </label>
            </div>
            {supplierInvoiceError && <p role="alert" className="mt-4 text-sm text-red-600">{supplierInvoiceError}</p>}
            <div className="mt-6 flex justify-end gap-3">
              <button type="button" onClick={() => setSupplierInvoiceFormOpen(false)} className="rounded-lg border border-gray-200 px-4 py-2 text-sm">Annuler</button>
              <button type="submit" className="rounded-lg bg-secondary px-4 py-2 text-sm text-white">Ajouter la facture</button>
            </div>
          </form>
        </div>
      )}

      {supplierPayment && !isClient && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-brand/30 p-4">
          <form
            onSubmit={(event) => {
              event.preventDefault();
              submitSupplierPayment();
            }}
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl"
          >
            <div className="flex items-start justify-between">
              <div>
                <h2 className="text-lg font-bold text-brand">Paiement fournisseur</h2>
                <p className="mt-1 text-xs text-gray-500">{supplierPayment.party} · {supplierPayment.reference}</p>
              </div>
              <button type="button" onClick={() => setSupplierPayment(null)} aria-label="Fermer" className="rounded-lg border border-gray-200 p-2">
                <X size={16} />
              </button>
            </div>
            <div className="mt-5 space-y-2 rounded-lg bg-gray-50 p-4 text-sm">
              <p>Total facture : <strong>{formatAmount(supplierPayment.total)}</strong></p>
              <p>Déjà payé : <strong>{formatAmount(supplierPayment.paid)}</strong></p>
              <p className="text-amber-700">Reste à payer : <strong>{formatAmount(supplierPayment.remaining)}</strong></p>
            </div>
            <label className="mt-5 block text-sm text-brand">
              Montant payé
              <input
                autoFocus
                required
                type="number"
                min="0.001"
                step="0.001"
                max={supplierPayment.remaining}
                value={supplierPaymentAmount}
                onChange={(event) => setSupplierPaymentAmount(event.target.value)}
                className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2.5 outline-none focus:border-secondary"
              />
            </label>
            {supplierPaymentError && <p role="alert" className="mt-3 text-sm text-red-600">{supplierPaymentError}</p>}
            <div className="mt-6 flex justify-end gap-3">
              <button type="button" onClick={() => setSupplierPayment(null)} className="rounded-lg border border-gray-200 px-4 py-2 text-sm">Annuler</button>
              <button type="submit" className="rounded-lg bg-secondary px-4 py-2 text-sm text-white">Confirmer le paiement</button>
            </div>
          </form>
        </div>
      )}

      {supplierDetails && !isClient && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-brand/30 p-4">
          <section className="max-h-[92vh] w-full max-w-3xl overflow-y-auto rounded-2xl bg-white shadow-xl">
            <div className="sticky top-0 z-10 flex items-start justify-between border-b border-gray-100 bg-white px-6 py-5">
              <div>
                <h2 className="text-lg font-bold text-brand">Détail de la facture</h2>
                <p className="mt-1 text-xs text-gray-500">Référence {supplierDetails.reference}</p>
              </div>
              <button type="button" onClick={() => setSupplierDetails(null)} aria-label="Fermer" className="rounded-lg border border-gray-200 p-2">
                <X size={16} />
              </button>
            </div>
            <div className="space-y-5 p-6">
              <section className="grid gap-3 md:grid-cols-2">
                <div className="rounded-xl border border-gray-200 bg-gray-50 p-4">
                  <p className="text-[10px] font-semibold text-gray-500">FOURNISSEUR</p>
                  <p className="mt-1 font-bold text-brand">{supplierDetails.party}</p>
                  <p className="mt-1 text-xs text-gray-500">Code : {supplierDetails.code}</p>
                  {supplierDetails.phone && <p className="mt-1 text-xs text-gray-500">N° : {supplierDetails.phone}</p>}
                  {supplierDetails.email && <p className="mt-1 truncate text-xs text-gray-500">{supplierDetails.email}</p>}
                </div>
                <div className="rounded-xl border border-gray-200 bg-gray-50 p-4">
                  <p className="text-[10px] font-semibold text-gray-500">CALENDrier</p>
                  <p className="mt-2 text-xs text-gray-500">Date facture : <strong className="text-brand">{supplierDetails.date}</strong></p>
                  <p className="mt-2 text-xs text-gray-500">Échéance : <strong className="text-brand">{supplierDetails.dueDate}</strong></p>
                </div>
              </section>

              <section className="grid gap-3 sm:grid-cols-3">
                <div className="rounded-xl border border-blue-100 bg-blue-50/50 p-4">
                  <p className="text-[10px] font-semibold text-gray-500">MONTANT TOTAL</p>
                  <p className="mt-2 text-lg font-bold text-brand">{formatAmount(supplierDetails.total)}</p>
                </div>
                <div className="rounded-xl border border-emerald-100 bg-emerald-50/50 p-4">
                  <p className="text-[10px] font-semibold text-gray-500">MONTANT PAYÉ</p>
                  <p className="mt-2 text-lg font-bold text-emerald-700">{formatAmount(supplierDetails.paid)}</p>
                </div>
                <div className="rounded-xl border border-amber-100 bg-amber-50/50 p-4">
                  <p className="text-[10px] font-semibold text-gray-500">RESTE À PAYER</p>
                  <p className="mt-2 text-lg font-bold text-amber-700">{formatAmount(supplierDetails.remaining)}</p>
                </div>
              </section>

              <div className="flex items-center justify-between">
                <h3 className="text-sm font-bold text-brand">Historique des paiements</h3>
                <StatusBadge status={supplierDetails.status} />
              </div>

              <section className="overflow-hidden rounded-xl border border-gray-200">
                <table className="w-full text-left text-xs">
                  <thead className="bg-gray-50 text-[10px] text-gray-500">
                    <tr>
                      <th className="px-4 py-3">N°</th>
                      <th className="px-4 py-3">DATE ET HEURE</th>
                      <th className="px-4 py-3 text-right">MONTANT ENCAISSÉ</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-gray-100">
                    {(supplierDetails.payments?.length ?? 0) > 0 ? (
                      supplierDetails.payments?.map((payment, index) => (
                        <tr key={payment.id}>
                          <td className="px-4 py-3 font-semibold text-brand">{String(index + 1).padStart(2, "0")}</td>
                          <td className="px-4 py-3 text-gray-500">{formatPaymentDate(payment.paidAt)}</td>
                          <td className="px-4 py-3 text-right font-bold text-emerald-700">{formatAmount(payment.amount)}</td>
                        </tr>
                      ))
                    ) : (
                      <tr>
                        <td colSpan={3} className="px-4 py-8 text-center text-gray-500">Aucun paiement enregistré.</td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </section>

              {(supplierDetails.email || supplierDetails.phone) && (
                <div className="flex flex-wrap items-center justify-end gap-2 border-t border-gray-100 pt-4">
                  {supplierDetails.email && (
                    <a
                      href={`mailto:${supplierDetails.email}?subject=${encodeURIComponent(`Facture fournisseur ${supplierDetails.reference}`)}`}
                      className="inline-flex items-center gap-2 rounded-lg border border-blue-200 px-3 py-2 text-sm font-medium text-blue-600 hover:bg-blue-50"
                    >
                      <Mail size={15} />
                      Contacter par email
                    </a>
                  )}
                  {supplierDetails.phone && (
                    <a
                      href={getWhatsAppUrl(supplierDetails.phone, supplierDetails.reference)}
                      target="_blank"
                      rel="noreferrer"
                      className="inline-flex items-center gap-2 rounded-lg border border-emerald-200 px-3 py-2 text-sm font-medium text-emerald-600 hover:bg-emerald-50"
                    >
                      <MessageCircle size={15} />
                      WhatsApp
                    </a>
                  )}
                </div>
              )}
            </div>
          </section>
        </div>
      )}

      {customerFormOpen && isClient && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-brand/30 p-4">
          <form onSubmit={submitCustomerForm} className="w-full max-w-xl rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between">
              <div>
                <h2 className="text-lg font-bold text-brand">
                  {editingCustomer ? "Modifier le carnet client" : "Créer un carnet client"}
                </h2>
                <p className="mt-1 text-xs text-gray-500">Saisissez les coordonnées du client.</p>
              </div>
              <button type="button" onClick={() => setCustomerFormOpen(false)} aria-label="Fermer" className="rounded-lg border border-gray-200 p-2">
                <X size={16} />
              </button>
            </div>

            <div className="mt-5 grid gap-4 sm:grid-cols-2">
              <label className="text-sm text-brand">
                Nom
                <input required value={customerForm.lastName} onChange={(event) => setCustomerForm({ ...customerForm, lastName: event.target.value })} className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2.5 outline-none focus:border-secondary" />
              </label>
              <label className="text-sm text-brand">
                Prénom
                <input required value={customerForm.firstName} onChange={(event) => setCustomerForm({ ...customerForm, firstName: event.target.value })} className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2.5 outline-none focus:border-secondary" />
              </label>
              <label className="text-sm text-brand">
                Numéro de téléphone
                <input required type="tel" value={customerForm.phone} onChange={(event) => setCustomerForm({ ...customerForm, phone: event.target.value })} className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2.5 outline-none focus:border-secondary" />
              </label>
              <label className="text-sm text-brand">
                CIN
                <input required inputMode="numeric" value={customerForm.cin} onChange={(event) => setCustomerForm({ ...customerForm, cin: event.target.value.replace(/\D/g, "") })} className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2.5 outline-none focus:border-secondary" />
              </label>
              <label className="text-sm text-brand">
                Numéro de carte grise
                <input required value={customerForm.grayCardNumber} onChange={(event) => setCustomerForm({ ...customerForm, grayCardNumber: event.target.value })} className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2.5 outline-none focus:border-secondary" />
              </label>
              <div>
                <span className="text-sm text-brand">Matriculation</span>
                <div className="mt-1 flex items-center gap-2">
                  <input
                    required
                    inputMode="numeric"
                    pattern="[0-9]+"
                    aria-label="Chiffres avant TN"
                    placeholder="123"
                    value={customerForm.plateBefore}
                    onChange={(event) => setCustomerForm({ ...customerForm, plateBefore: event.target.value.replace(/\D/g, "") })}
                    className="min-w-0 flex-1 rounded-lg border border-gray-200 px-3 py-2.5 outline-none focus:border-secondary"
                  />
                  <span className="font-bold text-secondary">TN</span>
                  <input
                    required
                    inputMode="numeric"
                    pattern="[0-9]+"
                    aria-label="Chiffres après TN"
                    placeholder="202"
                    value={customerForm.plateAfter}
                    onChange={(event) => setCustomerForm({ ...customerForm, plateAfter: event.target.value.replace(/\D/g, "") })}
                    className="min-w-0 flex-1 rounded-lg border border-gray-200 px-3 py-2.5 outline-none focus:border-secondary"
                  />
                </div>
                <p className="mt-1 text-xs text-gray-500">Exemple : 123 TN 202</p>
              </div>
            </div>

            {customerError && <p role="alert" className="mt-4 text-sm text-red-600">{customerError}</p>}

            <div className="mt-6 flex justify-end gap-3">
              <button type="button" onClick={() => setCustomerFormOpen(false)} className="rounded-lg border border-gray-200 px-4 py-2 text-sm">Annuler</button>
              <button type="submit" className="rounded-lg bg-secondary px-4 py-2 text-sm text-white">
                {editingCustomer ? "Enregistrer" : "Créer le carnet"}
              </button>
            </div>
          </form>
        </div>
      )}

      {assigningCustomer && isClient && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-brand/30 p-4">
          <section className="max-h-[90vh] w-full max-w-4xl overflow-y-auto rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between">
              <div>
                <h2 className="text-lg font-bold text-brand">Affecter une commande</h2>
                <p className="mt-1 text-xs text-gray-500">
                  Client : {assigningCustomer.firstName} {assigningCustomer.lastName}
                </p>
              </div>
              <button type="button" onClick={() => setAssigningCustomer(null)} aria-label="Fermer" className="rounded-lg border border-gray-200 p-2">
                <X size={16} />
              </button>
            </div>
            <p className="mt-4 rounded-lg bg-amber-50 p-3 text-xs text-amber-800">
              Commandes statiques de démonstration. Une commande affectée ne sera plus proposée aux autres clients.
            </p>
            <div className="mt-4 space-y-4">
              {availableOrders.map((order) => (
                <OrderDetails
                  key={order.id}
                  order={order}
                  formatAmount={formatAmount}
                  action={
                    <button
                      type="button"
                      onClick={() => assignOrder(assigningCustomer, order)}
                      className="rounded-lg bg-secondary px-3 py-2 text-xs font-medium text-white"
                    >
                      Affecter cette commande
                    </button>
                  }
                />
              ))}
              {availableOrders.length === 0 && (
                <p className="rounded-lg bg-gray-50 p-6 text-center text-sm text-gray-500">
                  Aucune commande disponible à affecter.
                </p>
              )}
            </div>
          </section>
        </div>
      )}

      {viewingOrdersCustomer && isClient && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-brand/30 p-4">
          <section className="max-h-[90vh] w-full max-w-4xl overflow-y-auto rounded-2xl bg-white p-6 shadow-xl">
            <div className="flex items-start justify-between">
              <div>
                <h2 className="text-lg font-bold text-brand">
                  Commandes de {viewingOrdersCustomer.firstName} {viewingOrdersCustomer.lastName}
                </h2>
                <p className="mt-1 text-xs text-gray-500">Commandes déjà affectées à ce carnet.</p>
              </div>
              <button type="button" onClick={() => setViewingOrdersCustomer(null)} aria-label="Fermer" className="rounded-lg border border-gray-200 p-2">
                <X size={16} />
              </button>
            </div>
            <div className="mt-5 space-y-4">
              {(assignedOrders[viewingOrdersCustomer.id] || []).map((order) => (
                <OrderDetails
                  key={order.id}
                  order={order}
                  formatAmount={formatAmount}
                  onReturnItem={(item) => returnOrderItem(viewingOrdersCustomer, order, item)}
                  action={
                    (order.remainingAmount ?? order.total) > 0 ? (
                      <button
                        type="button"
                        onClick={() => {
                          setPaymentError("");
                          setPaymentAmount("");
                          setPayingOrder({ customer: viewingOrdersCustomer, order });
                        }}
                        className="rounded-lg bg-secondary px-3 py-2 text-xs font-medium text-white"
                      >
                        Enregistrer un paiement
                      </button>
                    ) : (
                      <span className="inline-flex items-center gap-1 font-semibold text-emerald-700">
                        <CheckCircle2 size={16} /> Entièrement payée
                      </span>
                    )
                  }
                />
              ))}
              {(assignedOrders[viewingOrdersCustomer.id] || []).length === 0 && (
                <p className="rounded-lg bg-gray-50 p-6 text-center text-sm text-gray-500">
                  Aucune commande affectée à ce client.
                </p>
              )}
            </div>
          </section>
        </div>
      )}

      {payingOrder && isClient && (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-brand/30 p-4">
          <form
            onSubmit={(event) => {
              event.preventDefault();
              submitOrderPayment();
            }}
            className="w-full max-w-md rounded-2xl bg-white p-6 shadow-xl"
          >
            <div className="flex items-start justify-between">
              <div>
                <h2 className="text-lg font-bold text-brand">Encaisser un paiement</h2>
                <p className="mt-1 text-xs text-gray-500">
                  {payingOrder.customer.firstName} {payingOrder.customer.lastName} · {payingOrder.order.reference}
                </p>
              </div>
              <button type="button" onClick={() => setPayingOrder(null)} aria-label="Fermer" className="rounded-lg border border-gray-200 p-2">
                <X size={16} />
              </button>
            </div>
            <div className="mt-5 space-y-2 rounded-lg bg-gray-50 p-4 text-sm">
              <p>Total commande : <strong>{formatAmount(payingOrder.order.total)}</strong></p>
              <p>Déjà encaissé : <strong>{formatAmount(payingOrder.order.paidAmount ?? 0)}</strong></p>
              <p className="text-amber-700">Reste dû : <strong>{formatAmount(payingOrder.order.remainingAmount ?? payingOrder.order.total)}</strong></p>
            </div>
            <label className="mt-5 block text-sm text-brand">
              Montant encaissé maintenant
              <input
                autoFocus
                required
                type="number"
                min="0.001"
                step="0.001"
                max={payingOrder.order.remainingAmount ?? payingOrder.order.total}
                value={paymentAmount}
                onChange={(event) => setPaymentAmount(event.target.value)}
                className="mt-1 w-full rounded-lg border border-gray-200 px-3 py-2.5 outline-none focus:border-secondary"
              />
            </label>
            {paymentError && <p role="alert" className="mt-3 text-sm text-red-600">{paymentError}</p>}
            {orderError && <p role="alert" className="mt-3 text-sm text-red-600">{orderError}</p>}
            <div className="mt-6 flex justify-end gap-3">
              <button type="button" onClick={() => setPayingOrder(null)} className="rounded-lg border border-gray-200 px-4 py-2 text-sm">Annuler</button>
              <button type="submit" className="rounded-lg bg-secondary px-4 py-2 text-sm text-white">Confirmer le paiement</button>
            </div>
          </form>
        </div>
      )}

    </div>
  );
}

function OrderDetails({
  order,
  formatAmount,
  action,
  onReturnItem,
}: {
  order: CreditOrder;
  formatAmount: (amount: number) => string;
  action?: ReactNode;
  onReturnItem?: (item: CreditOrderItem) => void;
}) {
  return (
    <article className="overflow-hidden rounded-xl border border-gray-200">
      <div className="flex flex-wrap items-center justify-between gap-3 bg-gray-50 px-4 py-3 text-xs">
        <span className="font-semibold text-brand">{order.reference}</span>
        <span className="text-gray-500">Date de sélection : {order.selectedAt}</span>
        {action}
      </div>
      <div className="overflow-x-auto">
        <table className="w-full min-w-[620px] text-left text-xs">
          <thead className="text-[10px] text-gray-500">
            <tr>
              <th className="px-4 py-3">PIÈCE AUTO</th>
              <th className="px-4 py-3">RÉFÉRENCE</th>
              <th className="px-4 py-3">QUANTITÉ</th>
              <th className="px-4 py-3">PRIX DE VENTE / UNITÉ</th>
              <th className="px-4 py-3">TOTAL</th>
              {onReturnItem && <th className="px-4 py-3">RETOUR</th>}
            </tr>
          </thead>
          <tbody className="divide-y divide-gray-100">
            {order.items.map((item) => (
              <tr key={item.productReference}>
                <td className="px-4 py-3 text-brand">{item.productName}</td>
                <td className="px-4 py-3 text-gray-500">{item.productReference}</td>
                <td className="px-4 py-3">{item.quantity}</td>
                <td className="px-4 py-3">{formatAmount(item.sellingPrice)}</td>
                <td className="px-4 py-3 font-semibold">{formatAmount(item.quantity * item.sellingPrice)}</td>
                {onReturnItem && (
                  <td className="px-4 py-3">
                    <button
                      type="button"
                      onClick={() => onReturnItem(item)}
                      className="whitespace-nowrap rounded-lg border border-red-200 px-3 py-2 text-red-600 hover:bg-red-50"
                    >
                      Retourner
                    </button>
                  </td>
                )}
              </tr>
            ))}
            {order.items.length === 0 && (
              <tr>
                <td colSpan={onReturnItem ? 6 : 5} className="px-4 py-5 text-center text-gray-500">
                  Tous les produits de cette commande ont été retournés.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>
      <div className="flex flex-wrap justify-end gap-5 border-t border-gray-100 px-4 py-3 text-sm">
        <span>Total commande : <strong>{formatAmount(order.total)}</strong></span>
        <span>Montant encaissé : <strong className="text-emerald-700">{formatAmount(order.paidAmount ?? 0)}</strong></span>
        <span>Reste à payer : <strong className="text-amber-700">{formatAmount(order.remainingAmount ?? order.total)}</strong></span>
      </div>
      {(order.payments?.length ?? 0) > 0 && (
        <div className="border-t border-gray-100 px-4 py-3">
          <p className="mb-2 text-[10px] font-semibold text-gray-500">ENCAISSEMENTS</p>
          <div className="space-y-1">
            {order.payments?.map((payment) => (
              <p key={payment.id} className="text-xs text-brand">
                {payment.paidAt} — <strong>{formatAmount(payment.amount)}</strong>
              </p>
            ))}
          </div>
        </div>
      )}
    </article>
  );
}