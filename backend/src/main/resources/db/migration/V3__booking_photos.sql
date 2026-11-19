CREATE TABLE booking_photo (
 booking uuid PRIMARY KEY REFERENCES booking,
 content_type text NOT NULL CHECK(content_type IN ('image/jpeg','image/png')),
 bytes bytea NOT NULL CHECK(octet_length(bytes) BETWEEN 8 AND 2097152)
);
