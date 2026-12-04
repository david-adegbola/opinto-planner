import type { FastifyInstance } from "fastify";
import { z } from "zod";
import {
  FINNISH_INSTITUTIONS,
  InstitutionSectorSchema,
  getInstitutionById,
  searchInstitutions,
} from "@uef-planner/domain";

const ListInstitutionsQuerySchema = z.object({
  q: z.string().max(120).optional(),
  sector: InstitutionSectorSchema.optional(),
});

const InstitutionIdParamsSchema = z.object({
  id: z.string().min(1).max(64),
});

export async function registerInstitutionRoutes(app: FastifyInstance) {
  app.get("/api/institutions", async (request, reply) => {
    const { q, sector } = ListInstitutionsQuerySchema.parse(request.query);
    const institutions =
      q || sector ? searchInstitutions(q ?? "", sector) : FINNISH_INSTITUTIONS;

    reply.header("Cache-Control", "public, max-age=300, stale-while-revalidate=3600");
    return {
      institutions,
      total: institutions.length,
    };
  });

  app.get("/api/institutions/:id", async (request, reply) => {
    const { id } = InstitutionIdParamsSchema.parse(request.params);
    const institution = getInstitutionById(id);

    if (!institution) {
      return reply.code(404).send({
        error: "NotFound",
        message: `Finnish institution '${id}' not found.`,
      });
    }

    reply.header("Cache-Control", "public, max-age=300, stale-while-revalidate=3600");
    return { institution };
  });
}
