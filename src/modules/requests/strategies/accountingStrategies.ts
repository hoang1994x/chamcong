const toDateOrNull = (val: any): Date | null => {
  if (!val) return null;
  const d = val instanceof Date ? val : new Date(val);
  return Number.isNaN(d.getTime()) ? null : d;
};

const normalizePaymentType = (val: any): 'invoice' | 'no_invoice' => {
  if (!val) return 'invoice';
  const str = String(val).trim();
  if (str === 'invoice' || str === 'Có hóa đơn') return 'invoice';
  return 'no_invoice';
};

const syncCustomPaymentType = async (
  tx: any,
  request: any,
  rawPaymentType: any,
) => {
  const str = String(rawPaymentType || '').trim();
  if (!str) return;
  const currentFormData =
    request.form_data && typeof request.form_data === 'object'
      ? request.form_data
      : {};
  await tx.requests.update({
    where: { id: Number(request.id) },
    data: {
      form_data: {
        ...currentFormData,
        payment_type_label: str,
      },
    },
  });
};

export const createPaymentDetail = async ({
  request,
  requestData,
  data,
  transaction: tx,
}: any) => {
  const paymentRequest = data.payment_request;
  if (!paymentRequest) return;

  await syncCustomPaymentType(tx, request, paymentRequest.payment_type);

  await tx.payment_request.create({
    data: {
      request_id: Number(request.id),
      user_id: Number(requestData.requestor_id),
      payment_type: normalizePaymentType(paymentRequest.payment_type),
      payment_content: paymentRequest.payment_content || null,
      pay_to: paymentRequest.pay_to || null,
      amount: paymentRequest.amount ?? 0,
      currency: paymentRequest.currency || 'VND',
      due_date: toDateOrNull(paymentRequest.due_date),
      bank_account_number: paymentRequest.bank_account_number || null,
      beneficiary_name: paymentRequest.beneficiary_name || null,
      bank_name: paymentRequest.bank_name || null,
      created_at: new Date(),
      updated_at: new Date(),
    },
  });
};

export const createAdvanceMoneyDetail = async ({
  request,
  requestData,
  data,
  transaction: tx,
}: any) => {
  const advanceRequest = data.advance_request;
  if (!advanceRequest) return;

  await tx.advance_money_requests.create({
    data: {
      request_id: Number(request.id),
      user_id: Number(requestData.requestor_id),
      address: advanceRequest.address || null,
      amount: advanceRequest.amount ?? 0,
      reason: advanceRequest.reason || null,
      due_date: toDateOrNull(advanceRequest.due_date),
      bank_account_number: advanceRequest.bank_account_number || null,
      beneficiary_name: advanceRequest.beneficiary_name || null,
      bank_name: advanceRequest.bank_name || null,
      created_at: new Date(),
      updated_at: new Date(),
    },
  });
};

export const createAdvanceClearanceDetail = async ({
  request,
  data,
  transaction: tx,
}: any) => {
  const advanceClearanceRequest = data.advance_clearance_request;
  if (!advanceClearanceRequest) return;

  const advanceClearance = await tx.advance_clearances.create({
    data: {
      request_id: Number(request.id),
      address: advanceClearanceRequest.address || null,
      unspent_amount: advanceClearanceRequest.unspent_amount ?? null,
      bank_account_number: advanceClearanceRequest.bank_account_number || null,
      beneficiary_name: advanceClearanceRequest.beneficiary_name || null,
      bank_name: advanceClearanceRequest.bank_name || null,
      created_at: new Date(),
      updated_at: new Date(),
    },
  });

  if (
    Array.isArray(advanceClearanceRequest.vouchers) &&
    advanceClearanceRequest.vouchers.length > 0
  ) {
    const voucherRecords = advanceClearanceRequest.vouchers.map(
      (voucher: any) => ({
        advance_clearance_id: advanceClearance.id,
        voucher_number: voucher.voucher_number || null,
        voucher_date: toDateOrNull(voucher.voucher_date),
        amount: voucher.amount ?? 0,
        created_at: new Date(),
        updated_at: new Date(),
      }),
    );
    await tx.advance_clearance_vouchers.createMany({ data: voucherRecords });
  }

  if (
    Array.isArray(advanceClearanceRequest.spendings) &&
    advanceClearanceRequest.spendings.length > 0
  ) {
    const spendingRecords = advanceClearanceRequest.spendings.map(
      (spending: any) => ({
        advance_clearance_id: advanceClearance.id,
        document_number: spending.document_number || null,
        spending_date: toDateOrNull(spending.spending_date),
        amount: spending.amount ?? 0,
        created_at: new Date(),
        updated_at: new Date(),
      }),
    );
    await tx.advance_clearance_spendings.createMany({ data: spendingRecords });
  }
};

export const createInvoiceDetail = async ({
  request,
  data,
  transaction: tx,
}: any) => {
  const invoiceRequestData = data.invoice_request;
  if (
    !invoiceRequestData ||
    !invoiceRequestData.customer_name ||
    !Array.isArray(invoiceRequestData.items) ||
    invoiceRequestData.items.length === 0
  ) {
    return;
  }

  const invoiceRequest = await tx.invoice_requests.create({
    data: {
      request_id: Number(request.id),
      customer_name: invoiceRequestData.customer_name,
      customer_address: invoiceRequestData.customer_address || null,
      customer_tax_code: invoiceRequestData.customer_tax_code || null,
      created_at: new Date(),
    },
  });

  const invoiceItems = invoiceRequestData.items.map((item: any) => ({
    invoice_request_id: invoiceRequest.id,
    product_code: item.product_code || null,
    product_name: item.product_name,
    batch_number: item.batch_number || null,
    quantity: item.quantity ?? 0,
    unit: item.unit || null,
    unit_price: item.unit_price ?? 0,
    tax_rate: item.tax_rate ?? 0,
    notes: item.notes || null,
    created_at: new Date(),
  }));

  await tx.invoice_items.createMany({ data: invoiceItems });
};

export const createUnionPaymentDetail = async ({
  request,
  requestData,
  data,
  transaction: tx,
}: any) => {
  const unionPaymentRequest = data.union_payment_request;
  if (!unionPaymentRequest) return;

  await syncCustomPaymentType(tx, request, unionPaymentRequest.payment_type);

  await tx.union_payment_request.create({
    data: {
      request_id: Number(request.id),
      user_id: Number(requestData.requestor_id),
      payment_type: normalizePaymentType(unionPaymentRequest.payment_type),
      payment_content: unionPaymentRequest.payment_content || null,
      pay_to: unionPaymentRequest.pay_to || null,
      amount: unionPaymentRequest.amount ?? 0,
      currency: unionPaymentRequest.currency || 'VND',
      due_date: toDateOrNull(unionPaymentRequest.due_date),
      bank_account_number: unionPaymentRequest.bank_account_number || null,
      beneficiary_name: unionPaymentRequest.beneficiary_name || null,
      bank_name: unionPaymentRequest.bank_name || null,
      created_at: new Date(),
      updated_at: new Date(),
    },
  });
};

export const createBusinessPaymentDetail = async ({
  request,
  requestData,
  data,
  transaction: tx,
}: any) => {
  const businessPaymentRequest = data.business_payment_request;
  if (!businessPaymentRequest) return;

  await syncCustomPaymentType(tx, request, businessPaymentRequest.payment_type);

  await tx.business_payment_request.create({
    data: {
      request_id: Number(request.id),
      user_id: Number(requestData.requestor_id),
      payment_type: normalizePaymentType(businessPaymentRequest.payment_type),
      payment_content: businessPaymentRequest.payment_content || null,
      pay_to: businessPaymentRequest.pay_to || null,
      amount: businessPaymentRequest.amount ?? 0,
      currency: businessPaymentRequest.currency || 'VND',
      due_date: toDateOrNull(businessPaymentRequest.due_date),
      bank_account_number: businessPaymentRequest.bank_account_number || null,
      beneficiary_name: businessPaymentRequest.beneficiary_name || null,
      bank_name: businessPaymentRequest.bank_name || null,
      created_at: new Date(),
      updated_at: new Date(),
    },
  });
};

export const createBusinessAdvanceMoneyDetail = async ({
  request,
  requestData,
  data,
  transaction: tx,
}: any) => {
  const businessAdvanceMoneyRequest = data.business_advance_money_request;
  if (!businessAdvanceMoneyRequest) return;

  await tx.business_advance_money_requests.create({
    data: {
      request_id: Number(request.id),
      user_id: Number(requestData.requestor_id),
      address: businessAdvanceMoneyRequest.address || null,
      amount: businessAdvanceMoneyRequest.amount ?? 0,
      reason: businessAdvanceMoneyRequest.reason || null,
      due_date: toDateOrNull(businessAdvanceMoneyRequest.due_date),
      bank_account_number:
        businessAdvanceMoneyRequest.bank_account_number || null,
      beneficiary_name: businessAdvanceMoneyRequest.beneficiary_name || null,
      bank_name: businessAdvanceMoneyRequest.bank_name || null,
      created_at: new Date(),
      updated_at: new Date(),
    },
  });
};

export const createBusinessAdvanceClearanceDetail = async ({
  request,
  data,
  transaction: tx,
}: any) => {
  const businessAdvanceClearanceRequest =
    data.business_advance_clearance_request;
  if (!businessAdvanceClearanceRequest) return;

  const businessAdvanceClearance = await tx.business_advance_clearances.create({
    data: {
      request_id: Number(request.id),
      address: businessAdvanceClearanceRequest.address || null,
      unspent_amount: businessAdvanceClearanceRequest.unspent_amount ?? null,
      bank_account_number:
        businessAdvanceClearanceRequest.bank_account_number || null,
      beneficiary_name:
        businessAdvanceClearanceRequest.beneficiary_name || null,
      bank_name: businessAdvanceClearanceRequest.bank_name || null,
      created_at: new Date(),
      updated_at: new Date(),
    },
  });

  if (
    Array.isArray(businessAdvanceClearanceRequest.vouchers) &&
    businessAdvanceClearanceRequest.vouchers.length > 0
  ) {
    const voucherRecords = businessAdvanceClearanceRequest.vouchers.map(
      (voucher: any) => ({
        advance_clearance_id: businessAdvanceClearance.id,
        voucher_number: voucher.voucher_number || null,
        voucher_date: toDateOrNull(voucher.voucher_date),
        amount: voucher.amount ?? 0,
        created_at: new Date(),
        updated_at: new Date(),
      }),
    );
    await tx.business_advance_clearance_vouchers.createMany({
      data: voucherRecords,
    });
  }

  if (
    Array.isArray(businessAdvanceClearanceRequest.spendings) &&
    businessAdvanceClearanceRequest.spendings.length > 0
  ) {
    const spendingRecords = businessAdvanceClearanceRequest.spendings.map(
      (spending: any) => ({
        advance_clearance_id: businessAdvanceClearance.id,
        document_number: spending.document_number || null,
        spending_date: toDateOrNull(spending.spending_date),
        amount: spending.amount ?? 0,
        created_at: new Date(),
        updated_at: new Date(),
      }),
    );
    await tx.business_advance_clearance_spendings.createMany({
      data: spendingRecords,
    });
  }
};
