-- NIN number and face photo remain part of KYC; uploading a photo of the ID card is optional.
ALTER TABLE public.kyc_submissions ALTER COLUMN nin_card_path DROP NOT NULL;
