-- Ca làm việc của từng outlet. from/to là phút trong ngày kinh doanh: 300 = 05:00 hôm nay, 1740 = 05:00 hôm sau.
-- Số theo ca nằm trong rev_daily.data: c_<id> DT++, cp_<id> Pax, cb_<id> Bill.
alter table public.rev_outlets add column shifts jsonb not null
  default '[{"id":"d1","name":"Ca ngày","from":300,"to":1020,"c":0},{"id":"d2","name":"Ca tối","from":1020,"to":1320,"c":1},{"id":"d3","name":"Ca khuya","from":1320,"to":1740,"c":3}]'
  check (jsonb_typeof(shifts) = 'array');
