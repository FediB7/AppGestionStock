
import { useEffect, useState, type FormEvent } from "react";
import { isAxiosError } from "axios";
import { Link, useNavigate, useParams } from "react-router";
import { ArrowLeft, Save, RefreshCw, AlertCircle } from "lucide-react";

import PageHeader from "../../components/ui/PageHeader";
import {
  createProduct,
  getProductById,
  updateProduct,
  type ProductFormData,
} from "../../services/productService";
import {
  getAllCategories,
  type Category,
} from "../../services/categoryService";

interface ProductFormValues {
  reference: string;
  name: string;
  description: string;
  brand: string;
  purchasePrice: string;
  sellingPrice: string;
  quantity: string;
  minQuantity: string;
  categoryId: string;
  location: string;
  image: string;
}

type ProductFieldErrors = Partial<
  Record<keyof ProductFormValues, string>
>;

const INITIAL_VALUES: ProductFormValues = {
  reference: "",
  name: "",
  description: "",
  brand: "",
  purchasePrice: "",
  sellingPrice: "",
  quantity: "0",
  minQuantity: "0",
  categoryId: "",
  location: "",
  image: "",
};

const inputClassName =
  "w-full rounded-lg border border-gray-200 bg-white px-3 py-2.5 text-sm text-brand outline-none transition focus:border-secondary focus:ring-2 focus:ring-secondary/10";

const labelClassName =
  "mb-1.5 block text-xs font-semibold text-brand";

function getErrorMessage(error: unknown): string {
  if (isAxiosError<{ message?: string }>(error)) {
    return (
      error.response?.data?.message ||
      "Une erreur est survenue lors de la communication avec le serveur."
    );
  }

  return error instanceof Error
    ? error.message
    : "Une erreur inattendue est survenue.";
}

function validateProduct(values: ProductFormValues): ProductFieldErrors {
  const errors: ProductFieldErrors = {};

  if (!values.reference.trim()) {
    errors.reference = "La référence est obligatoire.";
  }

  if (!values.name.trim()) {
    errors.name = "Le nom du produit est obligatoire.";
  }

  if (!values.categoryId) {
    errors.categoryId = "Veuillez sélectionner une catégorie.";
  }

  const priceFields = [
    ["purchasePrice", "Le prix d'achat"],
    ["sellingPrice", "Le prix de vente"],
  ] as const;

  for (const [field, label] of priceFields) {
    const rawValue = values[field];
    const value = Number(rawValue);

    if (rawValue.trim() === "" || !Number.isFinite(value) || value < 0) {
      errors[field] = `${label} doit être un nombre positif ou égal à zéro.`;
    }
  }

  const quantityFields = [
    ["quantity", "La quantité"],
    ["minQuantity", "Le seuil minimal"],
  ] as const;

  for (const [field, label] of quantityFields) {
    const rawValue = values[field];
    const value = Number(rawValue);

    if (
      rawValue.trim() === "" ||
      !Number.isInteger(value) ||
      value < 0
    ) {
      errors[field] = `${label} doit être un entier positif ou égal à zéro.`;
    }
  }

  return errors;
}

export default function ProductFormPage() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  const isEditMode = Boolean(id);

  const [values, setValues] = useState<ProductFormValues>(INITIAL_VALUES);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [formError, setFormError] = useState("");
  const [fieldErrors, setFieldErrors] = useState<ProductFieldErrors>({});

  useEffect(() => {
    let active = true;

    async function loadFormData() {
      try {
        const categoryData = await getAllCategories();

        if (!active) return;

        setCategories(categoryData);

        if (id) {
          const product = await getProductById(id);

          if (!active) return;

          setValues({
            reference: product.reference,
            name: product.name,
            description: product.description,
            brand: product.brand,
            purchasePrice: String(product.purchasePrice),
            sellingPrice: String(product.sellingPrice),
            quantity: String(product.quantity),
            minQuantity: String(product.minQuantity),
            categoryId: product.categoryId,
            location: product.location,
            image: product.image,
          });
        }
      } catch (error) {
        if (active) {
          setLoadError(getErrorMessage(error));
        }
      } finally {
        if (active) {
          setLoading(false);
        }
      }
    }

    void loadFormData();

    return () => {
      active = false;
    };
  }, [id]);

  function updateField<K extends keyof ProductFormValues>(
    field: K,
    value: ProductFormValues[K]
  ) {
    setValues((current) => ({
      ...current,
      [field]: value,
    }));

    setFieldErrors((current) => ({
      ...current,
      [field]: undefined,
    }));

    setFormError("");
  }

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();

    const errors = validateProduct(values);
    setFieldErrors(errors);
    setFormError("");

    if (Object.keys(errors).length > 0) {
      setFormError("Veuillez corriger les champs signalés avant de continuer.");
      return;
    }

    const payload: ProductFormData = {
      reference: values.reference.trim(),
      name: values.name.trim(),
      description: values.description.trim(),
      brand: values.brand.trim(),
      purchasePrice: Number(values.purchasePrice),
      sellingPrice: Number(values.sellingPrice),
      quantity: Number(values.quantity),
      minQuantity: Number(values.minQuantity),
      categoryId: values.categoryId,
      location: values.location.trim(),
      image: values.image.trim(),
    };

    try {
      setSaving(true);

      if (id) {
        await updateProduct(id, payload);
      } else {
        await createProduct(payload);
      }

      navigate("/produits", {
        state: {
          successMessage: id
            ? "Le produit a été modifié avec succès."
            : "Le produit a été créé avec succès.",
        },
      });
    } catch (error) {
      setFormError(getErrorMessage(error));
    } finally {
      setSaving(false);
    }
  }

  function renderFieldError(field: keyof ProductFormValues) {
    const message = fieldErrors[field];

    if (!message) return null;

    return (
      <p className="mt-1 text-xs text-red-600">
        {message}
      </p>
    );
  }

  if (loading) {
    return (
      <div className="flex min-h-[300px] items-center justify-center">
        <div className="flex items-center gap-3 text-sm text-gray-500">
          <RefreshCw className="animate-spin text-secondary" size={20} />
          Chargement du formulaire...
        </div>
      </div>
    );
  }

  if (loadError) {
    return (
      <div className="rounded-2xl border border-red-200 bg-red-50 p-6">
        <div className="flex items-start gap-3">
          <AlertCircle className="mt-0.5 text-red-600" size={20} />
          <div>
            <h2 className="font-semibold text-red-700">
              Impossible de charger le formulaire
            </h2>
            <p className="mt-2 text-sm text-red-600">{loadError}</p>
            <Link
              to="/produits"
              className="mt-4 inline-flex text-sm font-semibold text-secondary hover:underline"
            >
              Retour aux produits
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <PageHeader
        title={isEditMode ? "Modifier un produit" : "Ajouter un produit"}
        description={
          isEditMode
            ? "Modifiez les informations du produit sélectionné."
            : "Renseignez les informations nécessaires pour enregistrer un nouveau produit."
        }
        actions={
          <Link
            to="/produits"
            className="inline-flex items-center gap-2 rounded-lg border border-gray-200 bg-white px-3 py-2.5 text-xs font-medium text-secondary transition hover:bg-lavender"
          >
            <ArrowLeft size={15} />
            Retour aux produits
          </Link>
        }
      />

      {formError && (
        <div
          role="alert"
          className="flex items-start gap-3 rounded-xl border border-red-200 bg-red-50 p-4 text-sm text-red-700"
        >
          <AlertCircle size={18} className="mt-0.5 shrink-0" />
          <p>{formError}</p>
        </div>
      )}

      <form
        onSubmit={handleSubmit}
        noValidate
        className="space-y-6"
      >
        <section className="rounded-2xl border border-gray-200 bg-white p-5 sm:p-6">
          <div className="mb-5">
            <h2 className="font-bold text-brand">Informations générales</h2>
            <p className="mt-1 text-xs text-gray-500">
              Identité du produit et classification.
            </p>
          </div>

          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            <div>
              <label className={labelClassName} htmlFor="reference">
                Référence *
              </label>
              <input
                id="reference"
                value={values.reference}
                onChange={(event) => updateField("reference", event.target.value)}
                className={inputClassName}
                placeholder="Ex : PROD-001"
                aria-invalid={Boolean(fieldErrors.reference)}
              />
              {renderFieldError("reference")}
            </div>

            <div>
              <label className={labelClassName} htmlFor="name">
                Nom du produit *
              </label>
              <input
                id="name"
                value={values.name}
                onChange={(event) => updateField("name", event.target.value)}
                className={inputClassName}
                placeholder="Nom du produit"
                aria-invalid={Boolean(fieldErrors.name)}
              />
              {renderFieldError("name")}
            </div>

            <div>
              <label className={labelClassName} htmlFor="categoryId">
                Catégorie *
              </label>
              <select
                id="categoryId"
                value={values.categoryId}
                onChange={(event) => updateField("categoryId", event.target.value)}
                className={inputClassName}
                aria-invalid={Boolean(fieldErrors.categoryId)}
              >
                <option value="">Sélectionner une catégorie</option>
                {categories.map((category) => (
                  <option key={category.id} value={category.id}>
                    {category.name}
                  </option>
                ))}
              </select>
              {renderFieldError("categoryId")}

              {categories.length === 0 && (
                <p className="mt-2 text-xs text-amber-700">
                  Aucune catégorie disponible. Créez d'abord une catégorie pour ajouter un produit.
                </p>
              )}
            </div>

            <div>
              <label className={labelClassName} htmlFor="brand">
                Marque
              </label>
              <input
                id="brand"
                value={values.brand}
                onChange={(event) => updateField("brand", event.target.value)}
                className={inputClassName}
                placeholder="Marque du produit"
              />
            </div>

            <div className="md:col-span-2">
              <label className={labelClassName} htmlFor="description">
                Description
              </label>
              <textarea
                id="description"
                value={values.description}
                onChange={(event) => updateField("description", event.target.value)}
                className={`${inputClassName} min-h-24 resize-y`}
                placeholder="Description facultative du produit"
              />
            </div>
          </div>
        </section>

        <section className="rounded-2xl border border-gray-200 bg-white p-5 sm:p-6">
          <div className="mb-5">
            <h2 className="font-bold text-brand">Prix et gestion du stock</h2>
            <p className="mt-1 text-xs text-gray-500">
              Les prix sont exprimés en dinars tunisiens (DT).
            </p>
          </div>

          <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
            <div>
              <label className={labelClassName} htmlFor="purchasePrice">
                Prix d'achat (DT) *
              </label>
              <input
                id="purchasePrice"
                type="number"
                min="0"
                step="0.001"
                value={values.purchasePrice}
                onChange={(event) => updateField("purchasePrice", event.target.value)}
                className={inputClassName}
                placeholder="0.000"
                aria-invalid={Boolean(fieldErrors.purchasePrice)}
              />
              {renderFieldError("purchasePrice")}
            </div>

            <div>
              <label className={labelClassName} htmlFor="sellingPrice">
                Prix de vente (DT) *
              </label>
              <input
                id="sellingPrice"
                type="number"
                min="0"
                step="0.001"
                value={values.sellingPrice}
                onChange={(event) => updateField("sellingPrice", event.target.value)}
                className={inputClassName}
                placeholder="0.000"
                aria-invalid={Boolean(fieldErrors.sellingPrice)}
              />
              {renderFieldError("sellingPrice")}
            </div>

            <div>
              <label className={labelClassName} htmlFor="quantity">
                Quantité en stock *
              </label>
              <input
                id="quantity"
                type="number"
                min="0"
                step="1"
                value={values.quantity}
                onChange={(event) => updateField("quantity", event.target.value)}
                className={inputClassName}
                aria-invalid={Boolean(fieldErrors.quantity)}
              />
              {renderFieldError("quantity")}
            </div>

            <div>
              <label className={labelClassName} htmlFor="minQuantity">
                Seuil minimal *
              </label>
              <input
                id="minQuantity"
                type="number"
                min="0"
                step="1"
                value={values.minQuantity}
                onChange={(event) => updateField("minQuantity", event.target.value)}
                className={inputClassName}
                aria-invalid={Boolean(fieldErrors.minQuantity)}
              />
              {renderFieldError("minQuantity")}
            </div>
          </div>
        </section>

        <section className="rounded-2xl border border-gray-200 bg-white p-5 sm:p-6">
          <div className="mb-5">
            <h2 className="font-bold text-brand">Informations complémentaires</h2>
            <p className="mt-1 text-xs text-gray-500">
              Emplacement et image du produit (facultatifs).
            </p>
          </div>

          <div className="grid grid-cols-1 gap-5 md:grid-cols-2">
            <div>
              <label className={labelClassName} htmlFor="location">
                Emplacement
              </label>
              <input
                id="location"
                value={values.location}
                onChange={(event) => updateField("location", event.target.value)}
                className={inputClassName}
                placeholder="Ex : Rayon A, étagère 2"
              />
            </div>

            <div>
              <label className={labelClassName} htmlFor="image">
                URL de l'image
              </label>
              <input
                id="image"
                type="url"
                value={values.image}
                onChange={(event) => updateField("image", event.target.value)}
                className={inputClassName}
                placeholder="https://..."
              />
            </div>
          </div>
        </section>

        <div className="flex flex-col-reverse gap-3 sm:flex-row sm:justify-end">
          <Link
            to="/produits"
            className="rounded-lg border border-gray-200 bg-white px-5 py-3 text-center text-sm font-medium text-secondary transition hover:bg-gray-50"
          >
            Annuler
          </Link>

          <button
            type="submit"
            disabled={saving || categories.length === 0}
            className="inline-flex items-center justify-center gap-2 rounded-lg bg-brand px-5 py-3 text-sm font-semibold text-white transition hover:bg-secondary disabled:cursor-not-allowed disabled:opacity-50"
          >
            {saving ? (
              <RefreshCw size={16} className="animate-spin" />
            ) : (
              <Save size={16} />
            )}
            {saving
              ? "Enregistrement..."
              : isEditMode
                ? "Enregistrer les modifications"
                : "Créer le produit"}
          </button>
        </div>
      </form>
    </div>
  );
}
