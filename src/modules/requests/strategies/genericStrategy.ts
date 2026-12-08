export const createGenericJsonDetail = async ({
  request,
  data,
  transaction: tx,
}: any) => {
  const rawPayload = data.form_data || data.details || data.formData || data;

  let detailPayload: any = {};
  if (typeof rawPayload === 'string') {
    try {
      detailPayload = JSON.parse(rawPayload);
    } catch {
      detailPayload = { raw_content: rawPayload };
    }
  } else if (rawPayload && typeof rawPayload === 'object') {
    const {
      id,
      requestName,
      requestType_id,
      requestTypeId,
      request_type_id,
      requestor_id,
      description,
      approvers,
      followers,
      files,
      ...filteredPayload
    } = rawPayload;
    detailPayload = filteredPayload;
  }

  await tx.requests.update({
    where: { id: Number(request.id) },
    data: { form_data: detailPayload },
  });
  request.form_data = detailPayload;
  console.info(
    `[Dynamic Strategy] Đã lưu form_data cho request_id=${request.id}`,
  );
};
