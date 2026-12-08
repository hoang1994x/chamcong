import { prismaClient } from '../../../database/prisma/prisma.service';
import { sendEmail } from '../../../service/sendmailService';

const toDateOrNull = (val: any): Date | null => {
  if (!val) return null;
  const d = val instanceof Date ? val : new Date(val);
  return Number.isNaN(d.getTime()) ? null : d;
};

export const createLeaveDetail = async ({
  request,
  data,
  transaction: tx,
}: any) => {
  const leaveRegistration = data.leave_registration;
  if (!leaveRegistration) return;

  const hours = parseFloat(leaveRegistration.hours);

  await tx.leave_registrations.create({
    data: {
      request_id: Number(request.id),
      start_time: toDateOrNull(leaveRegistration.start_time) || new Date(),
      end_time: toDateOrNull(leaveRegistration.end_time) || new Date(),
      hours: Number.isNaN(hours) ? null : hours,
      hours_text: leaveRegistration.hoursText || null,
      reason: leaveRegistration.reason || '',
      handover_user_id: leaveRegistration.handover_user_id
        ? Number(leaveRegistration.handover_user_id)
        : null,
    },
  });
};

export const createOvertimeDetail = async ({
  request,
  data,
  transaction: tx,
}: any) => {
  const overtimeRegistration = data.overtime_registration;
  if (!overtimeRegistration) return;

  const hours = parseFloat(overtimeRegistration.hours);

  await tx.overtime_registrations.create({
    data: {
      request_id: Number(request.id),
      start_time: toDateOrNull(overtimeRegistration.start_time) || new Date(),
      end_time: toDateOrNull(overtimeRegistration.end_time) || new Date(),
      hours: Number.isNaN(hours) ? 0 : hours,
      reason: overtimeRegistration.reason || '',
    },
  });
};

export const createTaskConfirmDetail = async ({
  request,
  data,
  transaction: tx,
}: any) => {
  const taskRegistration = data.task_registration;
  if (!taskRegistration) return;

  const hours = parseFloat(taskRegistration.hours);

  await tx.task_registrations.create({
    data: {
      request_id: Number(request.id),
      start_time: toDateOrNull(taskRegistration.start_time) || new Date(),
      end_time: toDateOrNull(taskRegistration.end_time) || new Date(),
      hours: Number.isNaN(hours) ? 0 : hours,
      reason: taskRegistration.reason || '',
    },
  });
};

export const createRecruitmentDetail = async ({
  request,
  data,
  transaction: tx,
}: any) => {
  const recruitmentRequest = data.recruitment_request;
  if (!recruitmentRequest) return;

  await tx.recruitment_requests.create({
    data: {
      request_id: Number(request.id),
      position: recruitmentRequest.position || null,
      quantity: recruitmentRequest.quantity
        ? Number(recruitmentRequest.quantity)
        : null,
      probation_start_date: toDateOrNull(
        recruitmentRequest.probation_start_date,
      ),
      probation_salary: recruitmentRequest.probation_salary ?? null,
      official_salary: recruitmentRequest.official_salary ?? null,
      recruitment_reason: recruitmentRequest.recruitment_reason || null,
      education_level: recruitmentRequest.education_level || null,
      foreign_language: recruitmentRequest.foreign_language || null,
      computer_skill: recruitmentRequest.computer_skill || null,
      contract_type: recruitmentRequest.contract_type || null,
      gender: recruitmentRequest.gender || null,
      age_range: recruitmentRequest.age_range || null,
      major: recruitmentRequest.major || null,
      experience: recruitmentRequest.experience || null,
      other_requirements: recruitmentRequest.other_requirements || null,
      work_location: recruitmentRequest.work_location || null,
      working_hours: recruitmentRequest.working_hours || null,
      job_description: recruitmentRequest.job_description || null,
      created_at: new Date(),
      updated_at: new Date(),
    },
  });
};

export const createTrainingDetail = async ({
  request,
  requestData,
  data,
  approvers,
  transaction: tx,
}: any) => {
  const trainingRequestData = data.training_request;
  if (!trainingRequestData) return;

  const startTime = toDateOrNull(trainingRequestData.start_time);
  const endTime = toDateOrNull(trainingRequestData.end_time);

  const createdTrainingRequest = await tx.training_request.create({
    data: {
      request_id: Number(request.id),
      course_name: trainingRequestData.course_name || '',
      training_provider: trainingRequestData.training_provider || null,
      start_time: startTime,
      end_time: endTime,
      session_count: trainingRequestData.session_count
        ? Number(trainingRequestData.session_count)
        : null,
      budget: trainingRequestData.budget ?? null,
      necessity: trainingRequestData.necessity || null,
      training_goal: trainingRequestData.training_goal || null,
      training_mode: trainingRequestData.training_mode || null,
      training_location_type:
        trainingRequestData.training_location_type || null,
      trainer_type: trainingRequestData.trainer_type || null,
      created_at: new Date(),
      updated_at: new Date(),
    },
  });

  if (Array.isArray(approvers) && approvers.length > 0) {
    const appBaseUrl = (process.env.APP_URL || 'http://localhost:3002').replace(
      /\/+$/,
      '',
    );
    for (const approver of approvers) {
      if (!approver?.user_id) continue;
      const approverUser = await prismaClient.users.findUnique({
        where: { id: Number(approver.user_id) },
      });
      if (approverUser?.email) {
        sendEmail({
          to: approverUser.email,
          subject: `Yêu cầu đào tạo mới cần phê duyệt: "${requestData.requestName}"`,
          body: `Có yêu cầu đào tạo mới cần bạn phê duyệt. Bạn có thể xem chi tiết tại đây: ${appBaseUrl}/training-request?view=detail&requestid=${request.id}`,
        });
      }
    }
  }

  if (
    Array.isArray(trainingRequestData.participants) &&
    trainingRequestData.participants.length > 0
  ) {
    const participantRecords = trainingRequestData.participants.map(
      (participant: any) => ({
        training_request_id: createdTrainingRequest.id,
        employee_code: participant.employee_code || '',
        employee_name: participant.employee_name || '',
        position: participant.position || null,
        department: participant.department || null,
        phone_number: participant.phone_number || null,
        email: participant.email || null,
        created_at: new Date(),
        updated_at: new Date(),
      }),
    );
    await tx.training_participants.createMany({ data: participantRecords });
  }
};

export const createPromotionDetail = async ({
  request,
  data,
  transaction: tx,
}: any) => {
  const detail = data.promotion_request || data.promotionRequest;
  if (!detail) return;

  await tx.promotion_requests.create({
    data: {
      request_id: Number(request.id),
      details: detail,
      created_at: new Date(),
      updated_at: new Date(),
    },
  });
};

export const createTransferDetail = async ({
  request,
  data,
  transaction: tx,
}: any) => {
  const detail = data.transfer_request || data.transferRequest;
  if (!detail) return;

  await tx.transfer_requests.create({
    data: {
      request_id: Number(request.id),
      details: detail,
      created_at: new Date(),
      updated_at: new Date(),
    },
  });
};

export const createResignationDetail = async ({
  request,
  data,
  transaction: tx,
}: any) => {
  const detail = data.resignation_request || data.resignationRequest;
  if (!detail) return;

  await tx.resignation_requests.create({
    data: {
      request_id: Number(request.id),
      details: detail,
      created_at: new Date(),
      updated_at: new Date(),
    },
  });
};
