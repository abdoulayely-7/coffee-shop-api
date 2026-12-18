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
cp .env.example .env          # puis remplacer JWT_SECRET et MINIAPP_CLIENT_SECRET
docker compose up -d          # PostgreSQL sur le port 5433
npm run db:deploy             # applique les migrations
npm run db:seed               # 8 catégories, 63 cafés, 1 utilisateur démo
npm run start:dev
```

| URL | Description |
|---|---|
| http://localhost:3000/api | Base de l'API |
| http://localhost:3000/docs | **Swagger** : documentation interactive |
| http://localhost:3000/docs/json | Spécification OpenAPI (JSON) |

**Utilisateur démo** : MSISDN `770000000` (code simulé `TESTCODE-770000000`)

### 🗂️ Données de démonstration

Le seed crée **63 cafés** répartis en **8 catégories**, chacun avec sa photo :

| Catégorie (`slug`) | Produits | Exemples |
|---|---|---|
| Arabica (`arabica`) | 14 | Moka d'Éthiopie, Kenya AA, Jamaïque Blue Mountain |
| Robusta (`robusta`) | 7 | Robusta Vietnam, Robusta Cameroun |
| Assemblages (`assemblage`) | 8 | Signature Maison, Assemblage Dakar |
| Espresso (`espresso`) | 8 | Espresso Classico, Espresso Napoli |
| Décaféiné (`decafeine`) | 5 | Décaféiné Colombie, Décaféiné Swiss Water |
| Café Touba (`cafe-touba`) | 8 | Café Touba Traditionnel, Café Touba Gingembre |
| Cafés gourmands (`gourmand`) | 7 | Café Vanille, Café Caramel, Café Bissap |
| Cafés glacés (`glace`) | 6 | Cold Brew Original, Latte Glacé, Dalgona |

De quoi tester tous les cas d'affichage :
- **Pagination** : 63 produits, soit 6 pages avec la limite par défaut (12).
- **Ruptures de stock** (`stock: 0`, `inStock: false`) : 6 produits, dont Robusta Vietnam et Cold Brew To Go.
- **Jamais vendus** (`salesCount: 0`) : absents des meilleures ventes.
- **Prix** : de 2 500 à 12 000 FCFA ; **intensité** de 2 à 5.

---

## 🔐 Authentification

L'utilisateur ne saisit **ni email ni mot de passe** : c'est la **mini app** qui s'authentifie
auprès du backend, à partir de l'identité Max it. L'utilisateur est identifié par son
**MSISDN** (son numéro de téléphone) et son compte est créé à sa première connexion.

```
Mini app ── miniSDK.login() (nativeLogin) ──▶ code à usage unique
Mini app ── POST /api/auth { client_id, client_secret, grant_type, code } ──▶ Backend
Backend  ── vérifie le client, puis le code → MSISDN ──▶ { session_token, expires_in }
Mini app ── Authorization: Bearer <session_token> ──▶ toutes les routes 🔐
```

1. Côté mini app, renseigner `utils/config.js` :

```js
BASE_URL: 'http://<hôte>:3000/api',
AUTH_URL: '/auth',
CLIENT_ID: 'coffee-shop-miniapp',      // = MINIAPP_CLIENT_ID
CLIENT_SECRET: '<MINIAPP_CLIENT_SECRET>',
GRANT_TYPE: 'client_credentials',
```

2. `utils/apis/auth.js` envoie le code en `application/x-www-form-urlencoded` (le JSON est aussi accepté) :

```
POST /api/auth
client_id=coffee-shop-miniapp&client_secret=...&grant_type=client_credentials&code=TESTCODE-770000000
```

3. Réponse (noms en snake_case, contrat attendu par la mini app) :

```json
{
  "session_token": "eyJhbGciOi...",
  "token_type": "Bearer",
  "expires_in": 604800,
  "user": { "id": 1, "msisdn": "770000000" }
}
```

4. La mini app envoie `Authorization: Bearer <session_token>` sur chaque requête et rouvre
   une session à l'expiration. `GET /api/auth/me` renvoie l'utilisateur courant.

| Réponse | Cause |
|---|---|
| **400** | Champ manquant, ou `grant_type` différent de `client_credentials` |
| **401** `Client non autorisé` | `client_id` / `client_secret` incorrects |
| **401** `Code de connexion invalide ou expiré` | Code refusé |

> ⚠️ **Mode formation** : le backend accepte les codes du SDK en mode simulation
> (`TESTCODE-<msisdn>`), sans les vérifier auprès de TCMPP. N'importe qui peut donc
> fabriquer un code : ne pas utiliser tel quel en production. La vérification réelle
> se branche dans `src/auth/login-code-verifier.ts`.
> Le `client_secret` est embarqué dans la mini app : il identifie l'application, il ne protège pas les données.

Dans Swagger : appeler `POST /api/auth`, puis bouton **Authorize** et coller le `session_token` (sans `Bearer`).

---

## 📚 Endpoints

🔓 public · 🔐 `session_token` obligatoire

| Méthode | Route | Accès | Rôle |
|---|---|---|---|
| POST | `/api/auth` | 🔓 | Ouvrir une session (code nativeLogin de la mini app) |
| GET | `/api/auth/me` | 🔐 | Utilisateur courant |
| GET | `/api/categories` | 🔓 | Types de cafés (+ nombre de produits) |
| GET | `/api/products` | 🔓 | Catalogue : `category`, `search`, `ids`, `sort`, `page`, `limit` |
| GET | `/api/products/best-sellers` | 🔓 | Meilleures ventes (`limit`, 6 par défaut) |
| GET | `/api/products/:id` | 🔓 | Détail d'un produit |
| POST | `/api/orders` | 🔐 | **Valider le panier local** `{ items: [{ productId, quantity }] }` → commande `PENDING` |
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
GET /api/products?ids=3,7,12&limit=50      # produits likés ou du panier local
```

`sort` : `newest` (défaut), `price_asc`, `price_desc`, `popular`.
Réponse paginée : `{ "data": [...], "meta": { "page", "limit", "total", "totalPages" } }`.

### ❤️ Likes et 🛒 panier : stockés dans la mini app

Le panier et les likes ne sont **pas** enregistrés sur le serveur : la mini app les garde dans
son stockage local (`wx.setStorageSync`). Ajouter, retirer ou liker ne coûte donc aucun appel API.

- **Stocker uniquement des identifiants** : `likes = [3, 7]`, `cart = [{ productId: 3, quantity: 2 }]`.
  Pas de prix : ils peuvent changer.
- **Afficher** la page « Mes likes » ou le panier : un seul appel `GET /api/products?ids=3,7&limit=50`
  pour obtenir les infos à jour (prix, stock, image). Un produit absent de la réponse n'existe plus :
  le retirer du stockage local.

### Commande

```json
POST /api/orders
{ "items": [{ "productId": 3, "quantity": 2 }, { "productId": 7, "quantity": 1 }] }
```

- Le backend **ne fait pas confiance au panier local** : il relit les produits, recalcule les prix et le total,
  et réserve le stock. Le montant qui fait foi est celui de la réponse.
- **Tout ou rien** : si un produit manque de stock (**409**) ou n'existe plus (**404**), rien n'est modifié.
  Le message indique le produit en cause pour mettre à jour le panier.
- **400** : panier vide, quantité hors de 1 à 99, produit en double, ou champ inconnu (ex. `price`).
- Après un **201**, vider le panier local.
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
  "details": ["code should not be empty"],
  "path": "/api/auth",
  "timestamp": "2026-12-10T10:00:00.000Z"
}
```

| Code | `error` | Cas typiques |
|---|---|---|
| 400 | `BAD_REQUEST` | Validation (`details`), panier vide, produit en double |
| 401 | `UNAUTHORIZED` | Token absent/invalide/expiré, client ou code de connexion refusé |
| 402 | `PAYMENT_DECLINED` | Paiement refusé |
| 404 | `NOT_FOUND` | Produit / commande introuvable |
| 409 | `CONFLICT` | Stock insuffisant, commande déjà payée |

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
  -e MINIAPP_CLIENT_ID="coffee-shop-miniapp" \
  -e MINIAPP_CLIENT_SECRET="secret-partage-avec-la-mini-app" \
  coffee-shop-api
```

Le conteneur applique les migrations en attente avant de démarrer.

---

## 🧱 Architecture

```
src/
├── auth/         session mini app (code nativeLogin → JWT), guards
├── users/        accès aux utilisateurs
├── categories/   types de cafés
├── products/     catalogue, recherche, meilleures ventes
├── orders/       commandes, paiement, annulation
├── payments/     simulateur de paiement
├── prisma/       client Prisma unique
└── common/       format d'erreur, pagination
```

Chaque module suit **Controller → Service → Repository** : le contrôleur gère le HTTP, le service porte les règles métier, le repository fait les requêtes Prisma. Les DTO décrivent les entrées (validées) et les sorties (documentées dans Swagger).
