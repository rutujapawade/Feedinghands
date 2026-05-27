// const express = require('express');
// const router = express.Router();
// const nodemailer = require('nodemailer');
// const Listing = require('../models/listing');

// // Create a nodemailer transporter
// const transporter = nodemailer.createTransport({
//     service: 'Gmail', // or your preferred email service
//     auth: {
//         user: process.env.EMAIL_USER,
//         pass: process.env.EMAIL_PASS
//     }
// });

// // Donation route: send an email notification when a donor donates food
// router.post('/:id/donate', async (req, res) => {
//     try {
//         const listingId = req.params.id;
//         // Retrieve the listing details using its ID
//         const listing = await Listing.findById(listingId);
//         if (!listing) {
//             req.flash('error', 'Listing not found');
//             return res.redirect('/listings');
//         }
        
//         // Use NGO email stored in the listing or fallback to the environment variable
//         const ngoEmail = listing.ngoEmail || process.env.NGO_EMAIL;
//         if (!ngoEmail) {
//             console.error('NGO email not provided.');
//         } else {
//             // Build the notification email
//             const mailOptions = {
//                 from: process.env.EMAIL_USER,
//                 to: ngoEmail,
//                 subject: 'New Food Donation Notification',
//                 text:`
// Hello,

// We are excited to inform you that a new food donation has been received for the listing: "${listing.title}".

// Below are the details of the donation:
// ------------------------------------------------------
// Donor: ${req.user.username}
// Donation Date: ${new Date().toLocaleString()}
// ------------------------------------------------------

// Please review the donation details and contact the donor if further coordination is needed regarding pickup or additional instructions. This donation helps us continue our mission to reduce food waste and support communities in need.

// For more information, please log into your admin dashboard to view the full details and update the status as necessary.

// Thank you for your ongoing support and dedication.

// Best regards,
// The Feeding Hands Team
// `

//             };

//             // Send the email notification
//             transporter.sendMail(mailOptions, (error, info) => {
//                 if (error) {
//                     console.error('Error sending email:', error);
//                 } else {
//                     console.log('Notification email sent:', info.response);
//                 }
//             });
//         }

//         req.flash('success', 'Thank you for your donation!');
//         res.redirect(`/listings/${listingId}`);
//     } catch (err) {
//         console.error(err);
//         req.flash('error', 'Something went wrong with your donation.');
//         res.redirect('/listings');
//     }
// });

// module.exports = router;

const express = require('express');
const router = express.Router();
const nodemailer = require('nodemailer');
const Listing = require('../models/listing');

// 1. Stripe Package ko require karein (Apni Secret Key ke saath jo .env mein hai)
const stripe = require('stripe')(process.env.STRIPE_SECRET_KEY);

// Create a nodemailer transporter
const transporter = nodemailer.createTransport({
    service: 'Gmail', 
    auth: {
        user: process.env.EMAIL_USER,
        pass: process.env.EMAIL_PASS
    }
});

// ==========================================
// ROUTE 1: FOOD DONATION ROUTE (Purani Route)
// ==========================================
router.post('/:id/donate', async (req, res) => {
    try {
        const listingId = req.params.id;
        const listing = await Listing.findById(listingId);
        if (!listing) {
            req.flash('error', 'Listing not found');
            return res.redirect('/listings');
        }
        
        const ngoEmail = listing.ngoEmail || process.env.NGO_EMAIL;
        if (!ngoEmail) {
            console.error('NGO email not provided.');
        } else {
            const mailOptions = {
                from: process.env.EMAIL_USER,
                to: ngoEmail,
                subject: 'New Food Donation Notification',
                text: `
Hello,

We are excited to inform you that a new food donation has been received for the listing: "${listing.title}".

Below are the details of the donation:
------------------------------------------------------
Donor: ${req.user ? req.user.username : 'Anonymous'}
Donation Date: ${new Date().toLocaleString()}
------------------------------------------------------

Thank you for your ongoing support and dedication.

Best regards,
The Feeding Hands Team
`
            };

            transporter.sendMail(mailOptions, (error, info) => {
                if (error) {
                    console.error('Error sending email:', error);
                } else {
                    console.log('Notification email sent:', info.response);
                }
            });
        }

        req.flash('success', 'Thank you for your donation!');
        res.redirect(`/listings/${listingId}`);
    } catch (err) {
        console.error(err);
        req.flash('error', 'Something went wrong with your donation.');
        res.redirect('/listings');
    }
});


// ==========================================
// ROUTE 2: MONEY DONATION ROUTE (INR Fix ke Saath)
// ==========================================
router.post('/moneydonation', async (req, res) => {
    try {
        // Form se amount ko extract karein
        const { amount, name, email } = req.body;

        if (!amount || isNaN(amount) || amount <= 0) {
            req.flash('error', 'Invalid donation amount');
            return res.redirect('/money             donation');
        }

        // Stripe Checkout Session Create Karein
        const session = await stripe.checkout.sessions.create({
            payment_method_types: ['card'],
            line_items: [{
                price_data: {
                    currency: 'inr', // <--- YAHAN FIX HAI: Isko USD se badal kar INR kar diya gaya hai!
                    product_data: {
                        name: `Money Donation from ${name || 'Donor'}`,
                    },
                    // Stripe hamesha amount ko lowest unit (paise) mein leta hai.
                    // Isliye agar user 10 likhega toh (10 * 100) = 1000 paise yaani ₹10 banega.
                    unit_amount: parseInt(amount) * 100, 
                },
                quantity: 1,
            }],
            mode: 'payment',
            // Payment poori hone par user kahan redirect hoga (localhost path badal sakte hain agar zaroorat ho)
            success_url: `${req.protocol}://${req.get('host')}/listings?success=true`,
            cancel_url: `${req.protocol}://${req.get('host')}/money  donation?cancel=true`,
        });

        // User ko Stripe ke checkout secure page par bhej dein
        res.redirect(303, session.url);

    } catch (err) {
        console.error("Stripe Session Error: ", err);
        req.flash('error', 'Something went wrong with the payment process.');
        res.redirect('/listings');
    }
});

module.exports = router;