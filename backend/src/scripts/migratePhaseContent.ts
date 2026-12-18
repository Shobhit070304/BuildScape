import "dotenv/config";
import mongoose from "mongoose";
import { Project } from "../models/Project";
import { ProjectPhaseContent } from "../models/ProjectPhaseContent";

async function migratePhaseContent() {
  const uri = process.env.MONGODB_URI;
  if (!uri) {
    console.error("❌ MONGODB_URI not set in .env");
    process.exit(1);
  }

  await mongoose.connect(uri);
  console.log("✅ Connected to MongoDB");

  const projects = await Project.find().select("_id slug phases").lean();
  let migratedPhases = 0;

  for (const project of projects) {
    const phasesWithInline = (project.phases ?? []).filter((p) => typeof p.content === "string" && p.content.length > 0);
    if (phasesWithInline.length > 0) {
      await ProjectPhaseContent.bulkWrite(
        phasesWithInline.map((phase) => ({
          updateOne: {
            filter: { projectId: project._id, phaseId: phase.id },
            update: {
              $setOnInsert: {
                projectId: project._id,
                projectSlug: project.slug,
                phaseId: phase.id,
                content: phase.content!,
              },
            },
            upsert: true,
          },
        }))
      );
      await Project.updateOne({ _id: project._id }, { $unset: { "phases.$[].content": "" } });
      migratedPhases += phasesWithInline.length;
      console.log(`  ✔ Migrated ${phasesWithInline.length} phase(s) for ${project.slug}`);
    }
  }

  console.log(`\n✅ Finished migrating ${migratedPhases} inline phase content block(s).`);
  await mongoose.disconnect();
  process.exit(0);
}

migratePhaseContent().catch((err) => {
  console.error("❌ Phase content migration failed:", err);
  process.exit(1);
});
