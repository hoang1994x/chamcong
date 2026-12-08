const toDateOrNull = (val: any): Date | null => {
  if (!val) return null;
  const d = val instanceof Date ? val : new Date(val);
  return Number.isNaN(d.getTime()) ? null : d;
};

const toTimeDate = (val: any): Date => {
  if (!val) return new Date('1970-01-01T00:00:00Z');
  if (val instanceof Date && !Number.isNaN(val.getTime())) return val;
  const str = String(val).trim();
  if (/^\d{1,2}:\d{2}(:\d{2})?$/.test(str)) {
    const normalized = str.length === 5 ? `${str}:00` : str;
    const d = new Date(`1970-01-01T${normalized}Z`);
    if (!Number.isNaN(d.getTime())) return d;
  }
  const d = new Date(str);
  return Number.isNaN(d.getTime()) ? new Date('1970-01-01T00:00:00Z') : d;
};

const mapDriverOptionToEnum = (val: any): any => {
  if (!val) return null;
  const str = String(val).trim();
  if (str === 'Tự lái' || str === 'T__l_i') return 'T__l_i';
  if (str === 'Thuê người lái' || str === 'Thu__ng__i_l_i')
    return 'Thu__ng__i_l_i';
  if (str === 'Thuê xe + Tài xế' || str === 'Thu__xe___T_i_x_')
    return 'Thu__xe___T_i_x_';
  return null;
};

export const createStationeryDetail = async ({
  request,
  data,
  transaction: tx,
}: any) => {
  const supplyStationery = data.supply_stationery;
  if (!Array.isArray(supplyStationery) || supplyStationery.length === 0) return;

  const records = supplyStationery.map((item: any) => ({
    request_id: Number(request.id),
    product_code: item.product_code || null,
    product_name: item.product_name || null,
    quantity: item.quantity !== undefined ? Number(item.quantity) : null,
    unit: item.unit || null,
    usage_purpose: item.usage_purpose || null,
    note: item.note || null,
    created_at: new Date(),
    updated_at: new Date(),
  }));

  await tx.supply_stationery.createMany({ data: records });
};

export const createMeetingRoomDetail = async ({
  request,
  data,
  transaction: tx,
}: any) => {
  const meetingRoom = data.meeting_room_request;
  if (!meetingRoom) return;

  await tx.meeting_room_requests.create({
    data: {
      request_id: Number(request.id),
      usage_date: toDateOrNull(meetingRoom.usage_date) || new Date(),
      start_time: toTimeDate(meetingRoom.start_time),
      end_time: toTimeDate(meetingRoom.end_time),
      location: meetingRoom.location || '',
      room_name: meetingRoom.room_name || '',
      purpose: meetingRoom.purpose || null,
      participant_count: meetingRoom.participant_count
        ? Number(meetingRoom.participant_count)
        : null,
      equipment_requirements: Array.isArray(meetingRoom.equipment_requirements)
        ? meetingRoom.equipment_requirements.join(', ')
        : meetingRoom.equipment_requirements || null,
      additional_notes: meetingRoom.additional_notes || null,
      created_at: new Date(),
    },
  });
};

export const createExpressDeliveryDetail = async ({
  request,
  data,
  transaction: tx,
}: any) => {
  const expressDelivery = data.express_delivery_request;
  if (!expressDelivery) return;

  await tx.express_delivery_requests.create({
    data: {
      request_id: Number(request.id),
      item_type: expressDelivery.item_type || '',
      item_weight: String(expressDelivery.item_weight || ''),
      delivery_method: expressDelivery.delivery_method || '',
      express_reason:
        expressDelivery.express_reason === ''
          ? null
          : expressDelivery.express_reason || null,
      expected_receive_date:
        expressDelivery.expected_receive_date === ''
          ? null
          : toDateOrNull(expressDelivery.expected_receive_date),
      receiving_unit: expressDelivery.receiving_unit || '',
      receiving_address: expressDelivery.receiving_address || '',
      recipient_name: expressDelivery.recipient_name || '',
      recipient_phone: expressDelivery.recipient_phone || '',
      created_at: new Date(),
      updated_at: new Date(),
    },
  });
};

export const createEquipmentRepairDetail = async ({
  request,
  data,
  transaction: tx,
}: any) => {
  const repair = data.office_equipment_repair;
  if (!repair) return;

  await tx.office_equipment_repair.create({
    data: {
      request_id: Number(request.id),
      asset_name: repair.asset_name || '',
      damage_description: repair.damage_description || '',
      damage_location: repair.damage_location || '',
      urgency_level: repair.urgency_level || '',
      detected_at: toDateOrNull(repair.detected_at) || new Date(),
      requester_phone: repair.requester_phone || '',
      proposed_solution: repair.proposed_solution || null,
    },
  });
};

export const createOfficeDocumentDetail = async ({
  request,
  data,
  transaction: tx,
}: any) => {
  const officeDoc = data.office_document_request;
  if (!officeDoc) return;

  await tx.office_documents.create({
    data: {
      request_id: Number(request.id),
      document_type: officeDoc.document_type || '',
      document_name: officeDoc.document_name || '',
      document_number: officeDoc.document_number || null,
      issue_date: toDateOrNull(officeDoc.issue_date),
      copy_count: officeDoc.copy_count ? Number(officeDoc.copy_count) : 1,
      purpose: officeDoc.purpose || null,
      approved_by: officeDoc.approved_by || null,
      seal_type: Array.isArray(officeDoc.seal_type)
        ? officeDoc.seal_type.join(', ')
        : officeDoc.seal_type || null,
      other_requirements: officeDoc.other_requirements || null,
      created_at: new Date(),
      updated_at: new Date(),
    },
  });
};

export const createOfficeEquipmentDetail = async ({
  request,
  data,
  transaction: tx,
}: any) => {
  const equipmentList = data.office_equipment_request;
  if (!Array.isArray(equipmentList) || equipmentList.length === 0) return;

  const records = equipmentList.map((item: any) => ({
    request_id: Number(request.id),
    name: item.name || null,
    reason: item.reason || null,
    unit: item.unit || null,
    quantity: item.quantity !== undefined ? Number(item.quantity) : null,
    unit_price: item.unit_price ?? null,
    reference_info: item.reference_info || null,
    handling_old_equipment: item.handling_old_equipment || null,
    created_at: new Date(),
    updated_at: new Date(),
  }));

  await tx.office_equipment_requests.createMany({ data: records });
};

export const createDocumentEditDetail = async ({
  request,
  data,
  transaction: tx,
}: any) => {
  const docEdit = data.document_edit_request;
  if (!docEdit) return;

  await tx.document_edit_requests.create({
    data: {
      request_id: Number(request.id),
      type: docEdit.type || '',
      document_name: docEdit.document_name || '',
      reason: docEdit.reason || null,
      deadline: toDateOrNull(docEdit.deadline),
      created_at: new Date(),
      updated_at: new Date(),
    },
  });
};

export const createNotarizationDetail = async ({
  request,
  data,
  transaction: tx,
}: any) => {
  const notarization = data.notarization_request;
  if (!notarization) return;

  await tx.notarization_requests.create({
    data: {
      request_id: Number(request.id),
      document_type: notarization.document_type || '',
      document_name: notarization.document_name || '',
      copies: Number(notarization.copies || 1),
      required_time: toDateOrNull(notarization.required_time) || new Date(),
      purpose: notarization.purpose || null,
      official_number: notarization.official_number || null,
      other_requirements: notarization.other_requirements || null,
      created_at: new Date(),
      updated_at: new Date(),
    },
  });
};

export const createVehicleDetail = async ({
  request,
  data,
  transaction: tx,
}: any) => {
  const vehicle = data.vehicle_request;
  if (!vehicle) return;

  const departureTime = toDateOrNull(vehicle.departure_time);
  const returnTime = toDateOrNull(vehicle.return_time);

  if (vehicle.driver_option) {
    const currentFormData =
      request.form_data && typeof request.form_data === 'object'
        ? request.form_data
        : {};
    await tx.requests.update({
      where: { id: Number(request.id) },
      data: {
        form_data: {
          ...currentFormData,
          driver_option_label: String(vehicle.driver_option),
        },
      },
    });
  }

  const createdVehicle = await tx.vehicle_requests.create({
    data: {
      request_id: Number(request.id),
      reason: vehicle.reason || null,
      route: vehicle.route || null,
      estimated_km: vehicle.estimated_km ?? null,
      pickup_location: vehicle.pickup_location || null,
      dropoff_location: vehicle.dropoff_location || null,
      departure_time: departureTime,
      participant_count: vehicle.participant_count
        ? Number(vehicle.participant_count)
        : null,
      return_time: returnTime,
      driver_option: mapDriverOptionToEnum(vehicle.driver_option),
      created_at: new Date(),
      updated_at: new Date(),
    },
  });

  if (Array.isArray(vehicle.passengers) && vehicle.passengers.length > 0) {
    const passengerRecords = vehicle.passengers.map((passenger: any) => ({
      vehicle_request_id: createdVehicle.id,
      full_name: passenger.full_name || '',
      department: passenger.department || null,
      phone: passenger.phone || null,
      notes: passenger.notes || null,
      created_at: new Date(),
      updated_at: new Date(),
    }));
    await tx.vehicle_passengers.createMany({ data: passengerRecords });
  }
};

export const createAdministrativeDetail = async ({
  request,
  data,
  transaction: tx,
}: any) => {
  const adminRequest = data.administrative_request;
  if (!adminRequest) return;

  await tx.administrative_requests.create({
    data: {
      request_id: Number(request.id),
      purpose: adminRequest.purpose || '',
      detailed_content: adminRequest.detailed_content || '',
      completion_time: toDateOrNull(adminRequest.completion_time),
      created_at: new Date(),
      updated_at: new Date(),
    },
  });
};

export const createLunchStopDetail = async ({
  request,
  data,
  transaction: tx,
}: any) => {
  const lunchStop = data.lunch_stop_request;
  if (!lunchStop) return;

  await tx.lunch_stop_requests.create({
    data: {
      request_id: Number(request.id),
      from_date: toDateOrNull(lunchStop.from_date) || new Date(),
      to_date: toDateOrNull(lunchStop.to_date),
      reason: lunchStop.reason || null,
      created_at: new Date(),
      updated_at: new Date(),
    },
  });
};
