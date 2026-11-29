import{i as e,n as t,t as n}from"./jsx-runtime-DyZJNswf.js";import{t as r}from"./Toast-Chpb5KQp.js";import{t as i}from"./eye-Bfm9IYe2.js";import{A as a,E as o,M as s,N as c,P as l,T as u,_ as d,j as f,k as p,n as m,t as h,w as g}from"./index-BnvCzZih.js";import{t as _}from"./useToast-Ooc3QilL.js";var v={name:`eye-off`,size:24,node:[[`path`,{d:`M10.733 5.076a10.744 10.744 0 0 1 11.205 6.575 1 1 0 0 1 0 .696 10.747 10.747 0 0 1-1.444 2.49`,key:`ct8e1f`}],[`path`,{d:`M14.084 14.158a3 3 0 0 1-4.242-4.242`,key:`151rxh`}],[`path`,{d:`M17.479 17.499a10.75 10.75 0 0 1-15.417-5.151 1 1 0 0 1 0-.696 10.75 10.75 0 0 1 4.446-5.143`,key:`13bj9a`}],[`path`,{d:`m2 2 20 20`,key:`1ooewy`}]]};v.node;var y=d(v),b={name:`loader-circle`,size:24,node:[[`path`,{d:`M21 12a9 9 0 1 1-6.219-8.56`,key:`13zald`}]],aliases:[`loader-2`]};b.node;var x=d(b),S=e(t(),1),C=n(),w=`https://hrmserver.dkpharma.io.vn`;function T(e,t=null){if(new URL(e,window.location.origin).origin!==window.location.origin)window.location.href=`/`;else if(t&&e.includes(`/api/v1/mcp/oauth/callback`)){let n=e.includes(`?`)?`&`:`?`;window.location.href=`${e}${n}token=${encodeURIComponent(t)}`}else window.location.href=e}function E(){let{login:e}=m(),{toasts:t,showToast:n}=_(),[d,v]=(0,S.useState)(``),[b,E]=(0,S.useState)(``),[D,O]=(0,S.useState)(!1),[k,A]=(0,S.useState)(!1),[j,M]=(0,S.useState)(``),[N,P]=(0,S.useState)(!1),F=(0,S.useRef)(!1);return(0,S.useEffect)(()=>{let t=new URLSearchParams(window.location.search);if(t.get(`logout`)===`unconfirmed`)M(`Đã xóa thông tin đăng nhập trên trình duyệt. Chưa xác nhận được việc kết thúc phiên tại máy chủ.`);else if(p(),s()){let e=t.get(`hrm`);e===`pending`?M(`Đã kết thúc phiên. Việc thu hồi phiên HRM riêng của ứng dụng đang được thử lại.`):e===`unknown`&&M(`Đã kết thúc phiên. Chưa xác nhận được trạng thái thu hồi phiên HRM.`)}else if(f()&&M(`Các phiên đăng nhập đang mâu thuẫn. Vui lòng đăng nhập lại để xác nhận đúng tài khoản.`),a()){u();let n=t.get(`redirect`)||`/`;A(!0),g().then(t=>{t&&e(t,a()),T(n,a())}).catch(()=>{M(`Chưa xác minh được phiên đăng nhập. Vui lòng đăng nhập lại.`)}).finally(()=>A(!1))}else f()||(A(!0),o().then(e=>{A(!1),e&&(u(),T(t.get(`redirect`)||`/`,e))}).catch(()=>{A(!1)}))},[e]),(0,C.jsxs)(`div`,{className:`login-wrapper`,children:[(0,C.jsx)(r,{toasts:t}),(0,C.jsxs)(`div`,{className:`login-card`,children:[(0,C.jsx)(`div`,{className:`login-logo-container`,children:N?(0,C.jsx)(h,{}):(0,C.jsx)(`img`,{src:`/dkpharmalogo.png`,alt:`DKPharma Logo`,className:`login-logo`,onError:()=>P(!0)})}),(0,C.jsx)(`h2`,{className:`login-title`,children:`ĐĂNG NHẬP HỆ THỐNG`}),(0,C.jsx)(`p`,{className:`login-subtitle`,children:`Hệ thống Chấm công & Tính lương Nội bộ DKPharma`}),j&&(0,C.jsx)(`div`,{className:`login-alert-error`,role:`alert`,children:(0,C.jsx)(`span`,{children:j})}),(0,C.jsxs)(`form`,{onSubmit:async t=>{if(t.preventDefault(),!F.current){if(M(``),!d.trim()||!b.trim())n(`Vui lòng nhập đầy đủ Username và Password.`,`error`);else try{F.current=!0,A(!0);let t=await fetch(`/api/v1/auth/login`,{method:`POST`,credentials:`include`,headers:{"Content-Type":`application/json`,"X-Auth-Operation":crypto.randomUUID?crypto.randomUUID():String(Date.now())},body:JSON.stringify({username:d.trim(),password:b})});if(!t.ok){let e=await t.json().catch(()=>null),n=Array.isArray(e?.message)?e.message.join(`, `):e?.message;throw Error(n||`Sai tên đăng nhập hoặc mật khẩu.`)}let r=await t.json(),i=r.accessToken||r.access_token||r.token;if(!i)throw Error(`Không nhận được mã xác thực từ máy chủ.`);l(i,null,r.hrmId),c(r.hrmId),u(),r.user&&e(r.user,i),n(`Đăng nhập thành công!`,`success`),T(new URLSearchParams(window.location.search).get(`redirect`)||`/`,i)}catch(e){let t=e?.message||`Đăng nhập thất bại. Vui lòng kiểm tra lại thông tin.`;M(t),n(t,`error`)}finally{F.current=!1,A(!1)}}},className:`login-form`,children:[(0,C.jsxs)(`div`,{className:`form-item`,children:[(0,C.jsx)(`label`,{className:`form-label`,htmlFor:`username`,children:`Username`}),(0,C.jsx)(`input`,{id:`username`,type:`text`,placeholder:`Username`,className:`form-control`,value:d,onChange:e=>v(e.target.value),autoComplete:`username`,autoFocus:!0,disabled:k,required:!0})]}),(0,C.jsxs)(`div`,{className:`form-item`,children:[(0,C.jsx)(`label`,{className:`form-label`,htmlFor:`password`,children:`Password`}),(0,C.jsxs)(`div`,{className:`relative-input-wrap`,children:[(0,C.jsx)(`input`,{id:`password`,type:D?`text`:`password`,placeholder:`Password`,className:`form-control`,value:b,onChange:e=>E(e.target.value),autoComplete:`current-password`,disabled:k,required:!0}),(0,C.jsx)(`button`,{type:`button`,onClick:()=>O(e=>!e),className:`password-toggle-btn`,tabIndex:-1,"aria-label":D?`Ẩn mật khẩu`:`Hiện mật khẩu`,children:D?(0,C.jsx)(y,{size:18}):(0,C.jsx)(i,{size:18})})]})]}),(0,C.jsxs)(`button`,{type:`submit`,className:`login-submit-btn`,disabled:k||!d||!b,children:[k&&(0,C.jsx)(x,{size:18,className:`animate-spin`,"aria-hidden":`true`}),(0,C.jsx)(`span`,{children:`Đăng Nhập`})]})]}),(0,C.jsxs)(`div`,{className:`login-footer-links`,children:[(0,C.jsxs)(`p`,{className:`login-footer-text`,children:[`Bạn chưa có tài khoản?`,` `,(0,C.jsx)(`a`,{href:`${w}/register`,className:`login-link`,children:`Đăng ký`})]}),(0,C.jsx)(`a`,{href:`${w}/forgot-password`,className:`login-link`,children:`Lấy lại mật khẩu...`})]}),(0,C.jsx)(`p`,{className:`login-policy`,children:`Đăng nhập đồng nghĩa với đã đồng ý điều khoản và chính sách của chúng tôi.`})]}),(0,C.jsx)(`style`,{children:`
        .login-wrapper {
          position: fixed;
          inset: 0;
          display: flex;
          align-items: center;
          justify-content: center;
          background: #f1f5f9;
          font-family: 'Inter', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
          z-index: 9999;
          padding: 16px;
        }

        .login-wrapper .login-card {
          width: 100%;
          max-width: 420px;
          padding: 36px 32px 28px;
          background: #ffffff;
          border-radius: 12px;
          box-shadow: 0 4px 20px -2px rgba(0, 0, 0, 0.08), 0 2px 6px -1px rgba(0, 0, 0, 0.04);
          border: 1px solid #e2e8f0;
          animation: loginFadeIn 0.3s ease-out;
        }

        @keyframes loginFadeIn {
          from { opacity: 0; transform: translateY(8px); }
          to { opacity: 1; transform: translateY(0); }
        }

        .login-logo-container {
          display: flex;
          align-items: center;
          justify-content: center;
          margin-bottom: 16px;
        }

        .login-logo {
          height: 48px;
          width: auto;
          object-fit: contain;
        }

        .login-title {
          text-align: center;
          font-size: 17px;
          font-weight: 700;
          color: #0f172a;
          letter-spacing: 0.3px;
          margin: 0 0 4px 0;
        }

        .login-subtitle {
          text-align: center;
          font-size: 12.5px;
          color: #64748b;
          margin: 0 0 22px 0;
        }

        .login-alert-error {
          display: flex;
          align-items: center;
          padding: 10px 14px;
          margin-bottom: 16px;
          background-color: #fef2f2;
          border: 1px solid #fecaca;
          border-radius: 8px;
          color: #dc2626;
          font-size: 13px;
          line-height: 1.4;
        }

        .login-form {
          display: flex;
          flex-direction: column;
          gap: 16px;
        }

        .form-item {
          display: flex;
          flex-direction: column;
          gap: 6px;
        }

        .login-wrapper .form-label {
          font-size: 13px;
          font-weight: 600;
          color: #1e293b;
        }

        .login-wrapper .form-control {
          width: 100%;
          padding: 9px 12px;
          font-size: 13.5px;
          background-color: #ffffff;
          border: 1px solid #cbd5e1;
          border-radius: 6px;
          color: #0f172a;
          outline: none;
          transition: border-color 0.15s ease, box-shadow 0.15s ease;
          box-sizing: border-box;
        }

        .login-wrapper .form-control:focus {
          border-color: #2563eb;
          box-shadow: 0 0 0 3px rgba(37, 99, 235, 0.15);
        }

        .login-wrapper .form-control:disabled {
          background-color: #f8fafc;
          opacity: 0.7;
          cursor: not-allowed;
        }

        .relative-input-wrap {
          position: relative;
          display: flex;
          align-items: center;
          width: 100%;
        }

        .relative-input-wrap .form-control {
          padding-right: 40px;
        }

        .password-toggle-btn {
          position: absolute;
          right: 10px;
          top: 50%;
          transform: translateY(-50%);
          display: flex;
          align-items: center;
          justify-content: center;
          background: none;
          border: none;
          color: #94a3b8;
          cursor: pointer;
          padding: 4px;
          border-radius: 4px;
          transition: color 0.15s ease;
        }

        .password-toggle-btn:hover {
          color: #475569;
        }

        .login-submit-btn {
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 8px;
          width: 100%;
          padding: 11px 16px;
          margin-top: 6px;
          background-color: #0f172a;
          border: 1px solid #0f172a;
          border-radius: 6px;
          color: #ffffff;
          font-size: 14px;
          font-weight: 600;
          cursor: pointer;
          transition: background-color 0.15s ease, opacity 0.15s ease;
        }

        .login-submit-btn:hover:not(:disabled) {
          background-color: #1e293b;
        }

        .login-submit-btn:disabled {
          opacity: 0.6;
          cursor: not-allowed;
        }

        .animate-spin {
          animation: spin 1s linear infinite;
        }

        @keyframes spin {
          from { transform: rotate(0deg); }
          to { transform: rotate(360deg); }
        }

        .login-footer-links {
          text-align: center;
          margin-top: 18px;
          display: flex;
          flex-direction: column;
          gap: 4px;
        }

        .login-footer-text {
          font-size: 13px;
          color: #64748b;
          margin: 0;
        }

        .login-link {
          color: #2563eb;
          text-decoration: none;
          font-size: 13px;
          font-weight: 500;
        }

        .login-link:hover {
          text-decoration: underline;
        }

        .login-policy {
          text-align: center;
          font-size: 11.5px;
          color: #94a3b8;
          margin-top: 16px;
          line-height: 1.4;
        }

        @media (max-width: 480px) {
          .login-wrapper .login-card {
            padding: 28px 20px 20px;
          }
        }
      `})]})}export{E as default};