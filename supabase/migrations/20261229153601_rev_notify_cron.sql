-- Gọi phần gửi thông báo mỗi 5 phút (3h, 10h, 14h giờ Việt Nam đều trúng đầu giờ)
create extension if not exists pg_net;
create extension if not exists pg_cron;
select cron.schedule('rev-notify', '*/5 * * * *', $$select rev_private.push_call('{}')$$);
