const Stripe = require('stripe');

const secret = 'whsec_mock';
const stripe = Stripe('sk_test_mock');

const payload = JSON.stringify({
  id: 'evt_test_123',
  type: 'payment_intent.succeeded',
  data: { object: { id: 'pi_test_123' } }
});

const signature = stripe.webhooks.generateTestHeaderString({
  payload,
  secret,
});

async function runTest() {
  console.log('Sending invalid signature...');
  try {
    const res1 = await fetch('http://localhost:3000/api/v1/webhooks/stripe', {
      method: 'POST',
      body: payload,
      headers: {
        'stripe-signature': 'invalid_signature',
        'Content-Type': 'application/json'
      }
    });
    console.log(res1.status, await res1.text());
  } catch (err) {
    console.error('Fetch error:', err.message);
  }

  console.log('Sending valid signature...');
  try {
    const res2 = await fetch('http://localhost:3000/api/v1/webhooks/stripe', {
      method: 'POST',
      body: payload,
      headers: {
        'stripe-signature': signature,
        'Content-Type': 'application/json'
      }
    });
    console.log(res2.status, await res2.text());
  } catch (err) {
    console.error('Fetch error:', err.message);
  }
}

runTest();
