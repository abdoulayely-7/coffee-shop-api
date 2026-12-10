/**
 * Copie les images des produits vers Cloudinary et met à jour imageUrl en base.
 * Prérequis : CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET dans .env
 * Lancement : npm run images:upload   (idempotent : les images déjà sur Cloudinary sont ignorées)
 */
import 'dotenv/config';
import { PrismaPg } from '@prisma/adapter-pg';
import { v2 as cloudinary } from 'cloudinary';
import { PrismaClient } from '../src/generated/prisma/client.js';

const FOLDER = 'coffee-shop/products';

function configureCloudinary(): void {
  const { CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY, CLOUDINARY_API_SECRET } =
    process.env;
  if (!CLOUDINARY_CLOUD_NAME || !CLOUDINARY_API_KEY || !CLOUDINARY_API_SECRET) {
    throw new Error(
      'Renseignez CLOUDINARY_CLOUD_NAME, CLOUDINARY_API_KEY et CLOUDINARY_API_SECRET dans .env',
    );
  }
  cloudinary.config({
    cloud_name: CLOUDINARY_CLOUD_NAME,
    api_key: CLOUDINARY_API_KEY,
    api_secret: CLOUDINARY_API_SECRET,
    secure: true,
  });
}

async function main(): Promise<void> {
  configureCloudinary();
  const prisma = new PrismaClient({
    adapter: new PrismaPg({ connectionString: process.env.DATABASE_URL! }),
  });

  try {
    const products = await prisma.product.findMany({ orderBy: { id: 'asc' } });
    for (const product of products) {
      if (product.imageUrl.includes('res.cloudinary.com')) {
        console.log(`= ${product.slug} déjà sur Cloudinary`);
        continue;
      }

      const uploaded = await cloudinary.uploader.upload(product.imageUrl, {
        folder: FOLDER,
        public_id: product.slug,
        overwrite: true,
      });
      // URL optimisée : format (webp/avif) et qualité automatiques, largeur max 800px
      const imageUrl = cloudinary.url(uploaded.public_id, {
        version: uploaded.version,
        fetch_format: 'auto',
        quality: 'auto',
        width: 800,
        crop: 'limit',
      });

      await prisma.product.update({
        where: { id: product.id },
        data: { imageUrl },
      });
      console.log(`+ ${product.slug} -> ${imageUrl}`);
    }
  } finally {
    await prisma.$disconnect();
  }
}

main().catch((error: unknown) => {
  const err = error as { error?: { message?: string }; message?: string };
  console.error(
    `Échec : ${err.error?.message ?? err.message ?? String(error)}`,
  );
  process.exitCode = 1;
});
