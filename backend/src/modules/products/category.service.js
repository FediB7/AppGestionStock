const prisma = require("../../config/database");
const ApiError = require("../../shared/utils/ApiError");

const MAX_NAME_LENGTH = 100;
const MAX_DESCRIPTION_LENGTH = 500;

function validateCategoryData(input, partial = false) {
  if (!input || typeof input !== "object" || Array.isArray(input)) {
    throw new ApiError(400, "Le corps de la requête doit être un objet JSON.");
  }

  const data = {};

  if (!partial || Object.hasOwn(input, "name")) {
    if (typeof input.name !== "string") {
      throw new ApiError(400, "Le nom de la catégorie est obligatoire.");
    }

    const name = input.name.trim();

    if (!name) {
      throw new ApiError(400, "Le nom ne peut pas être vide.");
    }

    if (name.length > MAX_NAME_LENGTH) {
      throw new ApiError(
        400,
        `Le nom ne doit pas dépasser ${MAX_NAME_LENGTH} caractères.`
      );
    }

    data.name = name;
  }

  if (Object.hasOwn(input, "description")) {
    if (input.description !== null && typeof input.description !== "string") {
      throw new ApiError(400, "La description doit être une chaîne de caractères.");
    }

    const description = input.description?.trim() ?? "";

    if (description.length > MAX_DESCRIPTION_LENGTH) {
      throw new ApiError(
        400,
        `La description ne doit pas dépasser ${MAX_DESCRIPTION_LENGTH} caractères.`
      );
    }

    data.description = description || null;
  }

  if (partial && Object.keys(data).length === 0) {
    throw new ApiError(400, "Aucune donnée valide à modifier.");
  }

  return data;
}

function handlePrismaError(error) {
  if (error.code === "P2002") {
    throw new ApiError(409, "Une catégorie avec ce nom existe déjà.");
  }

  throw error;
}

// GET /api/categories
async function getAllCategories() {
  return prisma.category.findMany({
    orderBy: {
      name: "asc"
    },
    include: {
      _count: {
        select: {
          products: true
        }
      }
    }
  });
}

// GET /api/categories/:id
async function getCategoryById(id) {
  const category = await prisma.category.findUnique({
    where: { id },
    include: {
      _count: {
        select: {
          products: true
        }
      }
    }
  });

  if (!category) {
    throw new ApiError(404, "Catégorie introuvable.");
  }

  return category;
}

// POST /api/categories
async function createCategory(input) {
  const data = validateCategoryData(input);

  try {
    return await prisma.category.create({
      data,
      include: {
        _count: {
          select: {
            products: true
          }
        }
      }
    });
  } catch (error) {
    handlePrismaError(error);
  }
}

// PUT /api/categories/:id
async function updateCategory(id, input) {
  const data = validateCategoryData(input);

  try {
    return await prisma.category.update({
      where: { id },
      data,
      include: {
        _count: {
          select: {
            products: true
          }
        }
      }
    });
  } catch (error) {
    if (error.code === "P2025") {
      throw new ApiError(404, "Catégorie introuvable.");
    }

    handlePrismaError(error);
  }
}

// DELETE /api/categories/:id
async function deleteCategory(id) {
  const category = await prisma.category.findUnique({
    where: { id },
    include: {
      _count: {
        select: {
          products: true
        }
      }
    }
  });

  if (!category) {
    throw new ApiError(404, "Catégorie introuvable.");
  }

  if (category._count.products > 0) {
    throw new ApiError(
      409,
      "Impossible de supprimer cette catégorie : elle est utilisée par des produits.",
      {
        productsCount: category._count.products
      }
    );
  }

  try {
    await prisma.category.delete({
      where: { id }
    });

    return {
      id: category.id,
      name: category.name
    };
  } catch (error) {
    // Protection supplémentaire en cas de suppression concurrente.
    if (error.code === "P2003") {
      throw new ApiError(
        409,
        "Impossible de supprimer cette catégorie : elle est utilisée par des produits."
      );
    }

    if (error.code === "P2025") {
      throw new ApiError(404, "Catégorie introuvable.");
    }

    throw error;
  }
}

module.exports = {
  getAllCategories,
  getCategoryById,
  createCategory,
  updateCategory,
  deleteCategory
};