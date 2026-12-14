import { useState } from "react";

import {
  Package,
  Search,
  Camera,
} from "lucide-react";

import defaultAvatar from "../assets/default-avatar.svg";

export default function Header() {

  // Charger la photo sauvegardée ou utiliser l'image par défaut
  const [avatar, setAvatar] = useState<string>(() => {
    return localStorage.getItem("stockmanager-avatar") || defaultAvatar;
  });

  // Modifier la photo de profil
  const handleAvatarChange = (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = event.target.files?.[0];

    if (!file) return;

    // Vérifier le format
    if (!file.type.startsWith("image/")) {
      alert("Veuillez sélectionner une image valide.");
      event.target.value = "";
      return;
    }

    // Limiter la taille à 1 Mo
    if (file.size > 1024 * 1024) {
      alert("La taille de l'image ne doit pas dépasser 1 Mo.");
      event.target.value = "";
      return;
    }

    const reader = new FileReader();

    reader.onload = () => {
      if (typeof reader.result !== "string") return;

      try {
        // Sauvegarder la photo localement dans le navigateur
        localStorage.setItem(
          "stockmanager-avatar",
          reader.result
        );

        setAvatar(reader.result);

      } catch {
        alert("Impossible de sauvegarder cette image.");
      }
    };

    reader.readAsDataURL(file);

    // Permet de sélectionner à nouveau le même fichier
    event.target.value = "";
  };

  return (
    <header
      className="flex min-h-[76px] items-center justify-between
                 gap-4 border-b border-[#DCD9EF]
                 bg-lavender px-5 md:px-8"
    >

      {/* LOGO */}
      <div className="flex items-center gap-3 shrink-0">

        <div className="flex h-11 w-11 items-center justify-center
                        rounded-lg bg-brand text-white">

          <Package size={27} />

        </div>

        <div>
          <h1 className="text-xl font-bold text-brand">
            StockManager
          </h1>

          <p className="text-[10px] tracking-wide text-secondary">
            INVENTORY CONTROL
          </p>
        </div>

      </div>

      {/* RECHERCHE ET PROFIL */}
      <div className="flex items-center gap-3 md:gap-6">

        {/* Recherche */}
        <div className="hidden sm:flex w-75 items-center gap-2
                        rounded-xl bg-white/80 px-4 py-2.5">

          <Search size={15} className="text-secondary" />

          <input
            type="text"
            placeholder="Rechercher un produit, un client..."
            className="w-full bg-transparent text-xs outline-none
                       placeholder:text-gray-400"
          />

        </div>

        {/* Profil utilisateur */}
        <div className="flex items-center gap-2">

          {/* Photo de profil modifiable */}
          <label
            htmlFor="avatar-upload"
            title="Modifier la photo de profil"
            className="group relative h-10 w-10 cursor-pointer
                       overflow-hidden rounded-full border-2
                       border-white shadow-sm"
          >

            <img
              src={avatar}
              alt="Photo de profil"
              className="h-full w-full object-cover"
            />

            {/* Icône caméra au survol */}
            <div className="absolute inset-0 flex items-center
                            justify-center bg-black/45 opacity-0
                            transition-opacity group-hover:opacity-100">

              <Camera size={16} className="text-white" />

            </div>

          </label>

          {/* Input image invisible */}
          <input
            id="avatar-upload"
            type="file"
            accept="image/*"
            className="hidden"
            onChange={handleAvatarChange}
          />

          <span className="text-xs font-bold text-brand">
            Admin
          </span>

        </div>

      </div>

    </header>
  );
}