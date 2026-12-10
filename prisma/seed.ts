/**
 * Données de démonstration (idempotent : peut être relancé sans doublon).
 * Lancement : npm run db:seed
 */
import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import bcrypt from 'bcryptjs';
import { PrismaClient } from '../src/generated/prisma/client.js';

const prisma = new PrismaClient({
  adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }),
});

const image = (unsplashId: string) =>
  `https://images.unsplash.com/photo-${unsplashId}?w=800&q=80&auto=format&fit=crop`;

const categories = [
  {
    slug: 'arabica',
    name: 'Arabica',
    description: 'Doux, aromatique, peu amer.',
  },
  {
    slug: 'robusta',
    name: 'Robusta',
    description: 'Corsé, riche en caféine, belle crema.',
  },
  {
    slug: 'assemblage',
    name: 'Assemblages',
    description: 'Mélanges équilibrés de plusieurs origines.',
  },
  {
    slug: 'espresso',
    name: 'Espresso',
    description: 'Torréfaction foncée pour machines espresso.',
  },
  {
    slug: 'decafeine',
    name: 'Décaféiné',
    description: 'Tout le goût, sans la caféine.',
  },
  {
    slug: 'cafe-touba',
    name: 'Café Touba',
    description: 'Café épicé au poivre de Guinée (djar).',
  },
];

const products = [
  {
    slug: 'moka-ethiopie',
    name: "Moka d'Éthiopie",
    category: 'arabica',
    origin: 'Éthiopie',
    intensity: 2,
    price: 6500,
    stock: 40,
    salesCount: 128,
    img: '1447933601403-0c6688de566e',
    description: 'Notes florales de jasmin et de fruits rouges, acidité vive.',
  },
  {
    slug: 'colombie-supremo',
    name: 'Colombie Supremo',
    category: 'arabica',
    origin: 'Colombie',
    intensity: 3,
    price: 5500,
    stock: 50,
    salesCount: 96,
    img: '1509042239860-f550ce710b93',
    description: 'Rond et équilibré, notes de caramel et de noisette.',
  },
  {
    slug: 'kenya-aa',
    name: 'Kenya AA',
    category: 'arabica',
    origin: 'Kenya',
    intensity: 3,
    price: 7000,
    stock: 25,
    salesCount: 41,
    img: '1495474472287-4d71bcdd2085',
    description: "Intense et fruité, notes de cassis et d'agrumes.",
  },
  {
    slug: 'guatemala-antigua',
    name: 'Guatemala Antigua',
    category: 'arabica',
    origin: 'Guatemala',
    intensity: 3,
    price: 6000,
    stock: 30,
    salesCount: 22,
    img: '1511920170033-f8396924c348',
    description: 'Chocolaté et légèrement épicé, finale longue.',
  },
  {
    slug: 'bresil-santos',
    name: 'Brésil Santos',
    category: 'arabica',
    origin: 'Brésil',
    intensity: 2,
    price: 4500,
    stock: 60,
    salesCount: 75,
    img: '1497935586351-b67a49e012bf',
    description: 'Doux, peu acide, notes de cacahuète grillée.',
  },
  {
    slug: 'robusta-cote-ivoire',
    name: "Robusta de Côte d'Ivoire",
    category: 'robusta',
    origin: "Côte d'Ivoire",
    intensity: 5,
    price: 3500,
    stock: 80,
    salesCount: 140,
    img: '1514432324607-a09d9b4aefdd',
    description: 'Puissant et terreux, idéal pour un café serré.',
  },
  {
    slug: 'robusta-ouganda',
    name: 'Robusta Ouganda',
    category: 'robusta',
    origin: 'Ouganda',
    intensity: 4,
    price: 3800,
    stock: 45,
    salesCount: 33,
    img: '1461023058943-07fcbe16d735',
    description: 'Corsé avec des notes de chocolat noir.',
  },
  {
    slug: 'robusta-vietnam',
    name: 'Robusta Vietnam',
    category: 'robusta',
    origin: 'Vietnam',
    intensity: 5,
    price: 3200,
    stock: 0,
    salesCount: 58,
    img: '1442512595331-e89e73853f31',
    description:
      'Très intense, parfait avec du lait concentré. (Rupture de stock)',
  },
  {
    slug: 'maison-signature',
    name: 'Signature Maison',
    category: 'assemblage',
    origin: 'Brésil / Éthiopie',
    intensity: 3,
    price: 5000,
    stock: 70,
    salesCount: 160,
    img: '1559056199-641a0ac8b55e',
    description: 'Notre assemblage phare, gourmand et équilibré.',
  },
  {
    slug: 'petit-dejeuner',
    name: 'Petit-Déjeuner',
    category: 'assemblage',
    origin: 'Colombie / Honduras',
    intensity: 2,
    price: 4200,
    stock: 55,
    salesCount: 64,
    img: '1517701604599-bb29b565090c',
    description: 'Léger et doux pour bien commencer la journée.',
  },
  {
    slug: 'afrique-intense',
    name: 'Afrique Intense',
    category: 'assemblage',
    origin: 'Kenya / Tanzanie / Ouganda',
    intensity: 4,
    price: 5200,
    stock: 35,
    salesCount: 18,
    img: '1541167760496-1628856ab772',
    description: 'Assemblage africain corsé aux notes fruitées.',
  },
  {
    slug: 'espresso-classico',
    name: 'Espresso Classico',
    category: 'espresso',
    origin: 'Italie (torréfaction)',
    intensity: 4,
    price: 5800,
    stock: 65,
    salesCount: 112,
    img: '1572442388796-11668a67e53d',
    description: 'Crema dense, notes de cacao et de fruits secs.',
  },
  {
    slug: 'ristretto-forte',
    name: 'Ristretto Forte',
    category: 'espresso',
    origin: 'Inde / Brésil',
    intensity: 5,
    price: 6200,
    stock: 30,
    salesCount: 47,
    img: '1485808191679-5f86510681a2',
    description: 'Court et très intense, pour les amateurs de caractère.',
  },
  {
    slug: 'lungo-doux',
    name: 'Lungo Doux',
    category: 'espresso',
    origin: 'Colombie / Pérou',
    intensity: 3,
    price: 5400,
    stock: 40,
    salesCount: 12,
    img: '1507133750040-4a8f57021571',
    description: 'Pour tasse longue, notes de céréales grillées.',
  },
  {
    slug: 'decafeine-colombie',
    name: 'Décaféiné Colombie',
    category: 'decafeine',
    origin: 'Colombie',
    intensity: 2,
    price: 5600,
    stock: 30,
    salesCount: 26,
    img: '1504630083234-14187a9df0f5',
    description: "Décaféiné à l'eau, rond et caramélisé.",
  },
  {
    slug: 'decafeine-espresso',
    name: 'Décaféiné Espresso',
    category: 'decafeine',
    origin: 'Brésil',
    intensity: 3,
    price: 5900,
    stock: 20,
    salesCount: 9,
    img: '1520031441872-265e4ff70366',
    description: "Toute la crema d'un espresso, sans caféine.",
  },
  {
    slug: 'touba-traditionnel',
    name: 'Café Touba Traditionnel',
    category: 'cafe-touba',
    origin: 'Sénégal',
    intensity: 4,
    price: 2500,
    stock: 100,
    salesCount: 210,
    img: '1501339847302-ac426a4a7cbb',
    description:
      'Torréfié avec le djar (poivre de Guinée) et le clou de girofle.',
  },
  {
    slug: 'touba-extra-djar',
    name: 'Café Touba Extra Djar',
    category: 'cafe-touba',
    origin: 'Sénégal',
    intensity: 5,
    price: 3000,
    stock: 60,
    salesCount: 87,
    img: '1498804103079-a6351b050096',
    description: 'Version plus épicée, pour les amateurs de piquant.',
  },
  {
    slug: 'touba-doux',
    name: 'Café Touba Doux',
    category: 'cafe-touba',
    origin: 'Sénégal',
    intensity: 3,
    price: 2800,
    stock: 45,
    salesCount: 0,
    img: '1512568400610-62da28bc8a13',
    description: 'Moins épicé, parfait pour découvrir le café Touba.',
  },
  {
    slug: 'touba-moulu-fin',
    name: 'Café Touba Moulu Fin',
    category: 'cafe-touba',
    origin: 'Sénégal',
    intensity: 4,
    price: 2700,
    stock: 50,
    salesCount: 0,
    img: '1534687941688-651ccaafbff8',
    description: 'Mouture fine prête à infuser.',
  },
];

const DEMO_USER = {
  email: 'demo@coffee.shop',
  name: 'Compte Démo',
  password: 'Password123',
};

async function main(): Promise<void> {
  for (const category of categories) {
    await prisma.category.upsert({
      where: { slug: category.slug },
      create: category,
      update: { name: category.name, description: category.description },
    });
  }

  const categoryIds = new Map(
    (await prisma.category.findMany()).map((category) => [
      category.slug,
      category.id,
    ]),
  );

  for (const { img, category, ...product } of products) {
    const data = { ...product, categoryId: categoryIds.get(category)! };
    await prisma.product.upsert({
      where: { slug: product.slug },
      create: { ...data, imageUrl: image(img) },
      // imageUrl non écrasé : conserve les URL Cloudinary après npm run images:upload
      update: data,
    });
  }

  await prisma.user.upsert({
    where: { email: DEMO_USER.email },
    create: {
      email: DEMO_USER.email,
      name: DEMO_USER.name,
      passwordHash: await bcrypt.hash(DEMO_USER.password, 10),
    },
    update: {},
  });

  console.log(
    `Seed terminé : ${categories.length} catégories, ${products.length} produits, ` +
      `compte ${DEMO_USER.email} / ${DEMO_USER.password}`,
  );
}

main()
  .catch((error) => {
    console.error(error);
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
