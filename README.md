# ☕ Coffee Shop API

Backend du projet fil rouge **« Vente en ligne de cafés »** pour la formation **mini apps Tencent Cloud**.
Les apprenants réalisent la mini app (front) et consomment cette API REST.

- **Stack** : NestJS 12 · TypeScript · PostgreSQL 16 · Prisma 7 · JWT · Swagger
- **Images** : URL publiques (Unsplash) par défaut, copiables vers **Cloudinary** (offre gratuite)
- **Paiement** : simulé (aucune donnée bancaire stockée)

---

## 🚀 Démarrage rapide

Prérequis : Node.js 22+ (24 recommandé), Docker.

```bash
npm install
cp .env.example .env          # puis remplacer JWT_SECRET (openssl rand -base64 48)
docker compose up -d          # PostgreSQL sur le port 5433
npm run db:deploy             # applique les migrations
npm run db:seed               # 6 catégories, 20 cafés, 1 compte démo
npm run start:dev
```

| URL | Description |
|---|---|
| http://localhost:3000/api | Base de l'API |
| http://localhost:3000/docs | **Swagger** : documentation interactive |
| http://localhost:3000/docs/json | Spécification OpenAPI (JSON) |

**Compte démo** : `demo@coffee.shop` / `Password123`

---

## 🔐 Authentification

1. `POST /api/auth/login` (ou `/api/auth/register`) renvoie :

```json
{
  "accessToken": "eyJhbGciOi...",
  "tokenType": "Bearer",
  "expiresIn": 604800,
  "user": { "id": 1, "email": "demo@coffee.shop", "name": "Compte Démo" }
}
```

2. Stocker `accessToken` dans le stockage local de la mini app.
3. L'envoyer sur chaque requête : `Authorization: Bearer <accessToken>`.
4. Au démarrage de la mini app, appeler `GET /api/auth/me` : un **401** signifie token expiré → retour à l'écran de connexion.

Dans Swagger : bouton **Authorize**, coller uniquement le token (sans `Bearer`).

---

## 📚 Endpoints

🔓 public · 🔐 token obligatoire · 🔓➕ public, mais enrichi si un token est envoyé (`likedByMe`)

| Méthode | Route | Accès | Rôle |
|---|---|---|---|
| POST | `/api/auth/register` | 🔓 | Créer un compte (connecte directement) |
| POST | `/api/auth/login` | 🔓 | Se connecter |
| GET | `/api/auth/me` | 🔐 | Utilisateur courant |
| GET | `/api/categories` | 🔓 | Types de cafés (+ nombre de produits) |
| GET | `/api/products` | 🔓➕ | Catalogue : `category`, `search`, `sort`, `page`, `limit` |
| GET | `/api/products/best-sellers` | 🔓➕ | Meilleures ventes (`limit`, 6 par défaut) |
| GET | `/api/products/:id` | 🔓➕ | Détail d'un produit |
| POST | `/api/products/:id/like` | 🔐 | Liker (idempotent) |
| DELETE | `/api/products/:id/like` | 🔐 | Retirer son like |
| GET | `/api/me/likes` | 🔐 | Page « Mes likes » |
| GET | `/api/cart` | 🔐 | Voir le panier |
| POST | `/api/cart/items` | 🔐 | Ajouter `{ productId, quantity? }` (s'additionne) |
| PATCH | `/api/cart/items/:productId` | 🔐 | Changer la quantité `{ quantity }` |
| DELETE | `/api/cart/items/:productId` | 🔐 | Retirer une ligne |
| DELETE | `/api/cart` | 🔐 | Vider le panier |
| POST | `/api/orders` | 🔐 | **Valider le panier** → commande `PENDING` |
| GET | `/api/orders` | 🔐 | Historique des commandes |
| GET | `/api/orders/:id` | 🔐 | Détail d'une commande |
| POST | `/api/orders/:id/pay` | 🔐 | **Paiement simulé** → `PAID` |
| POST | `/api/orders/:id/cancel` | 🔐 | Annuler une commande non payée |
| GET | `/api/health` | 🔓 | État de l'API |

### Exemples de catalogue

```
GET /api/products?category=cafe-touba
GET /api/products?search=éthiopie&sort=price_asc
GET /api/products?sort=popular&page=2&limit=6
```

`sort` : `newest` (défaut), `price_asc`, `price_desc`, `popular`.
Réponse paginée : `{ "data": [...], "meta": { "page", "limit", "total", "totalPages" } }`.

### Panier et commande

- Toute modification du panier **renvoie le panier complet** (`items`, `itemsCount`, `total`) : pas besoin de le recharger.
- `POST /api/orders` réserve le stock et vide le panier. Si un produit manque de stock, **rien n'est modifié** (409).
- Les **meilleures ventes** (`salesCount`) ne sont comptées qu'au **paiement**.
- Annuler une commande `PENDING` remet les produits en stock.

### 💳 Paiement simulé

```json
POST /api/orders/12/pay
{ "cardNumber": "4242424242424242", "cardHolder": "AWA DIOP" }
```

| Carte | Résultat |
|---|---|
| `4000000000000002` | ❌ **402** `PAYMENT_DECLINED` (pour tester l'affichage d'erreur) |
| toute autre carte à 16 chiffres | ✅ **200**, commande `PAID` |

---

## ⚠️ Format des erreurs

Toutes les erreurs ont la même forme, à gérer une seule fois côté front :

```json
{
  "statusCode": 400,
  "error": "BAD_REQUEST",
  "message": "Les données envoyées sont invalides",
  "details": ["email must be an email"],
  "path": "/api/auth/register",
  "timestamp": "2026-12-10T10:00:00.000Z"
}
```

| Code | `error` | Cas typiques |
|---|---|---|
| 400 | `BAD_REQUEST` | Validation (`details`), panier vide |
| 401 | `UNAUTHORIZED` | Token absent/invalide/expiré, mauvais identifiants |
| 402 | `PAYMENT_DECLINED` | Paiement refusé |
| 404 | `NOT_FOUND` | Produit / commande introuvable |
| 409 | `CONFLICT` | Email déjà utilisé, stock insuffisant, commande déjà payée |

---

## 💰 Prix

Les prix (`price`, `total`, `lineTotal`) sont des **entiers en FCFA**. Le front se charge du formatage (`4 500 FCFA`).

---

## 📱 Configuration de la mini app (Tencent Cloud)

Les mini apps n'appellent que des domaines **HTTPS déclarés** dans la console :

- **request** : le domaine de l'API déployée (ex. `https://api.mon-domaine.com`)
- **downloadFile / images** : `https://images.unsplash.com` et/ou `https://res.cloudinary.com`

En local, activer l'option de l'outil de développement qui désactive la vérification des domaines.

---

## 🖼️ Images sur Cloudinary (optionnel)

1. Créer un compte gratuit sur cloudinary.com.
2. Renseigner `CLOUDINARY_CLOUD_NAME`, `CLOUDINARY_API_KEY`, `CLOUDINARY_API_SECRET` dans `.env` (**jamais commités**).
3. Lancer :

```bash
npm run images:upload
```

Les images sont copiées dans le dossier `coffee-shop/products` et `imageUrl` est mis à jour avec une URL optimisée (format et qualité automatiques). Le script est relançable sans doublon.

---

## 🛠️ Scripts

| Script | Rôle |
|---|---|
| `npm run start:dev` | API en mode watch |
| `npm run build` / `npm run start:prod` | Build et lancement production |
| `npm run db:migrate -- --name <nom>` | Créer une migration (développement) |
| `npm run db:deploy` | Appliquer les migrations |
| `npm run db:seed` | Données de démo (réinitialise stock et ventes des produits de démo) |
| `npm run db:reset` | ⚠️ Vide la base, rejoue les migrations et le seed |
| `npm run db:studio` | Interface Prisma Studio |
| `npm test` | Tests unitaires |
| `npm run test:e2e` | Tests e2e (base `coffee_shop_test` du conteneur Docker) |
| `npm run lint` | Linter |

---

## 🐳 Docker

```bash
docker build -t coffee-shop-api .
docker run -p 3000:3000 \
  -e DATABASE_URL="postgresql://user:pass@host:5432/coffee_shop" \
  -e JWT_SECRET="un-secret-long-et-aleatoire" \
  coffee-shop-api
```

Le conteneur applique les migrations en attente avant de démarrer.

---

## 🧱 Architecture

```
src/
├── auth/         inscription, connexion, JWT, guards
├── users/        accès aux utilisateurs
├── categories/   types de cafés
├── products/     catalogue, recherche, meilleures ventes
├── likes/        likes et page « mes likes »
├── cart/         panier
├── orders/       commandes, paiement, annulation
├── payments/     simulateur de paiement
├── prisma/       client Prisma unique
└── common/       format d'erreur, pagination
```

Chaque module suit **Controller → Service → Repository** : le contrôleur gère le HTTP, le service porte les règles métier, le repository fait les requêtes Prisma. Les DTO décrivent les entrées (validées) et les sorties (documentées dans Swagger).
