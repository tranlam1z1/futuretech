-- DropForeignKey
ALTER TABLE "role_grants" DROP CONSTRAINT "role_grants_branch_id_fkey";

-- AddForeignKey
ALTER TABLE "role_grants" ADD CONSTRAINT "role_grants_branch_id_fkey" FOREIGN KEY ("branch_id") REFERENCES "branches"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
