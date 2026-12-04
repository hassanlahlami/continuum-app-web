# COM-01 — nouvel écran de connexion (app-web et admin-web)

**Intention** : l'écran actuel est jugé trop simple ; viser la fiche COM-01 (`Instructions/docs/pages/01-commun.md`).

**Approches** : A — deux panneaux, identité de la banque via `getThemeManifest`/`getPublicAsset` simulés
(**choisie**, résultat rapide) ; B — A + endpoints backend et stockage des images (plus complet, plus long) ;
C — carte centrée avec logo (trop proche de l'existant).

**Contenu** : panneau image + nom de la plateforme ; logo, sélecteur de langue (fr/en/ar, écran de connexion
seulement), bascule de thème ; mot de passe affichable, alerte Verr. Maj, envoi en cours, compte à rebours 429,
service indisponible avec « Réessayer » ; mobile sans image ; RTL ; tokens `--ct-*` seulement.

**Hors périmètre** : endpoints backend (repli : nom « Continuum », sans image), mentions légales (aucun champ
au contrat), traduction du reste de l'application. Traductions en/ar ⟨à valider⟩.
