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
      for (const skill of CANONICAL_SKILLS) {
        await prisma.skillDefinition.upsert({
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
        });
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

        for (const req of role.requirements) {
          await prisma.roleSkillRequirement.upsert({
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
          });
        }
      }

      catalogSynced = true;
    } finally {
      pendingSync = null;
    }
  })();

  return pendingSync;
}
