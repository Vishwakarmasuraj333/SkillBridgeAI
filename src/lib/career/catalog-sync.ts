import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/db";
import { CANONICAL_SKILLS, SYSTEM_ROLE_TEMPLATES } from "./skill-catalog";

let catalogSynced = false;
let pendingSync: Promise<void> | null = null;

/**
 * Ensures canonical skill definitions and versioned system role templates exist in MariaDB.
 */
export async function ensureCareerCatalogSeeded(): Promise<void> {
  if (catalogSynced) return;
  if (pendingSync) return pendingSync;

  pendingSync = (async () => {
    try {
      // Fast-path check: skip 100+ remote upserts when catalog is already populated
      const [skillCount, roleCount] = await Promise.all([
        prisma.skillDefinition.count(),
        prisma.roleTemplate.count({ where: { isSystem: true } }),
      ]);
      if (skillCount >= CANONICAL_SKILLS.length && roleCount >= SYSTEM_ROLE_TEMPLATES.length) {
        catalogSynced = true;
        return;
      }

      const chunkSize = 6;
      for (let i = 0; i < CANONICAL_SKILLS.length; i += chunkSize) {
        const chunk = CANONICAL_SKILLS.slice(i, i + chunkSize);
        await Promise.all(
          chunk.map((skill) =>
            prisma.skillDefinition.upsert({
              where: { slug: skill.slug },
              update: {
                canonicalName: skill.canonicalName,
                category: skill.category,
                aliases: skill.aliases as Prisma.InputJsonValue,
                prerequisiteSlugs: skill.prerequisiteSlugs as Prisma.InputJsonValue,
                description: skill.description,
                defaultResources: skill.resources as unknown as Prisma.InputJsonValue,
              },
              create: {
                slug: skill.slug,
                canonicalName: skill.canonicalName,
                category: skill.category,
                aliases: skill.aliases as Prisma.InputJsonValue,
                prerequisiteSlugs: skill.prerequisiteSlugs as Prisma.InputJsonValue,
                description: skill.description,
                defaultResources: skill.resources as unknown as Prisma.InputJsonValue,
              },
            })
          )
        );
      }

      for (const role of SYSTEM_ROLE_TEMPLATES) {
        const upsertedRole = await prisma.roleTemplate.upsert({
          where: { slug: role.slug },
          update: {
            title: role.title,
            version: role.version,
            domain: role.domain,
            description: role.description,
          },
          create: {
            slug: role.slug,
            title: role.title,
            version: role.version,
            domain: role.domain,
            description: role.description,
            isSystem: true,
          },
        });

        await Promise.all(
          role.requirements.map((req) =>
            prisma.roleSkillRequirement.upsert({
              where: {
                roleTemplateId_skillSlug: {
                  roleTemplateId: upsertedRole.id,
                  skillSlug: req.skillSlug,
                },
              },
              update: {
                importance: req.importance,
                importanceWeight: req.importanceWeight,
                targetProficiency: req.targetProficiency,
                recommendedOrder: req.recommendedOrder,
                rationale: req.rationale,
              },
              create: {
                roleTemplateId: upsertedRole.id,
                skillSlug: req.skillSlug,
                importance: req.importance,
                importanceWeight: req.importanceWeight,
                targetProficiency: req.targetProficiency,
                recommendedOrder: req.recommendedOrder,
                rationale: req.rationale,
              },
            })
          )
        );
      }

      catalogSynced = true;
    } finally {
      pendingSync = null;
    }
  })();

  return pendingSync;
}
