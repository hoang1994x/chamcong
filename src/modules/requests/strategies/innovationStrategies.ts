export const createInnovationDetail = async ({
  request,
  innovationProposalData,
  transaction: tx,
}: any) => {
  if (!innovationProposalData) return;

  await tx.innovation_proposals.create({
    data: {
      request_id: Number(request.id),
      ...innovationProposalData,
      created_at: new Date(),
      updated_at: new Date(),
    },
  });
  console.info(`Đã tạo sáng kiến cho request_id=${request.id}`);
};
