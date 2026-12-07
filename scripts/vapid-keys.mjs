import webpush from "web-push";

const keys = webpush.generateVAPIDKeys();
console.log("Додайте у змінні середовища (Vercel → Settings → Environment Variables):\n");
console.log(`VAPID_PUBLIC_KEY=${keys.publicKey}`);
console.log(`VAPID_PRIVATE_KEY=${keys.privateKey}`);
console.log("VAPID_SUBJECT=mailto:you@company.com");
