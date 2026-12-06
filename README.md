# PTIT · Xếp thử lịch học

Tiện ích Microsoft Edge giúp sinh viên PTIT thử các nhóm lớp trước khi đăng ký tín chỉ. Bấm vào một dòng lớp để xem ngay lịch theo tuần, kiểm tra trùng tiết và so sánh các nhóm của cùng môn. Việc đăng ký chính thức vẫn do bạn thực hiện trên [cổng đăng ký môn học PTIT](https://dkmh.ptit.edu.vn/course-registration/).

## Cài đặt trên Edge

1. Trên GitHub, chọn **Code → Download ZIP** rồi giải nén.
2. Mở `edge://extensions` và bật **Chế độ nhà phát triển** (*Developer mode*).
3. Chọn **Load unpacked** và mở thư mục `extension` (chứa `manifest.json`, `planner.js` và `schedule.js`).
4. Tải lại trang đăng ký môn học. Khi trang hiển thị danh sách lớp, bạn sẽ thấy bảng **Lịch xếp thử** phía trên phần đăng ký.

## Xếp thử một nhóm lớp

1. Mở **Tất cả môn học** và chọn môn. Mỗi mã môn xuất hiện một lần. Nếu cần lọc tiếp, mở **Tất cả giảng viên** và chọn người dạy. Một nhóm có nhiều giảng viên vẫn là một dòng lớp. Chọn bất kỳ giảng viên nào được nhận diện trong nhóm đều hiện dòng đó.
2. Bấm vào **tên môn hoặc dòng lớp** để thêm toàn bộ các buổi của nhóm vào lịch. Các ô xanh là những tiết đã chọn. Bấm lại dòng đó hoặc nút **×** cạnh tên nhóm để bỏ. Cột **Chọn** của trường dành cho thao tác đăng ký chính thức.
3. Bấm vào **thứ** ở đầu bảng tuần để xem các buổi trong ngày, hoặc bấm một **ô tiết có lịch** để xem chi tiết buổi học. Giảng viên, phòng và cơ sở được hiển thị khi bảng lớp có thông tin.

**Khi đổi nhóm**, tiện ích kiểm tra nhóm mới với các môn còn lại. Nếu lịch phù hợp, nhóm mới thay nhóm cũ. Nếu có xung đột, các tiết trùng hiện màu đỏ với dấu **!** và bạn giữ được lịch đang xếp. Hai lớp cùng học thứ Năm, tiết 3 vẫn có thể chọn cùng nhau nếu học vào các tuần khác nhau.

## Dữ liệu và phạm vi

- Tiện ích đọc bảng lớp đang hiển thị và xử lý lịch ngay trong tab. Bạn có thể xếp thử trước giờ đăng ký khi trường đã công bố thời khóa biểu. Tiện ích không gửi yêu cầu đăng ký hay giữ chỗ.
- Bộ lọc môn và giảng viên lấy dữ liệu trên trang danh sách hiện tại. Để lọc toàn bộ danh sách, chọn **Tất cả** ở mục **Số dòng** của cổng PTIT.
- Lịch hiển thị ít nhất 20 tuần. Tuần 1 bắt đầu từ thứ Hai của tuần có buổi học sớm nhất mà tiện ích đã đọc. Nếu không đọc đủ thời khóa biểu của một nhóm, tiện ích sẽ báo khi bạn chọn nhóm đó.
- Lịch xếp thử chỉ được giữ trong bộ nhớ của tab. Tải lại hoặc đóng tab sẽ xóa các lựa chọn.

## Mã nguồn

Tiện ích dùng JavaScript thuần và Manifest V3. Có thể nạp trực tiếp thư mục mã nguồn vào Edge.

| Tệp | Chức năng |
| --- | --- |
| [extension/manifest.json](extension/manifest.json) | Khai báo phiên bản, tên miền và các tệp JavaScript mà Edge nạp. |
| [extension/schedule.js](extension/schedule.js) | Đọc ngày và tiết từ thời khóa biểu, kiểm tra xung đột khi chọn hoặc thay nhóm. |
| [extension/planner.js](extension/planner.js) | Đọc bảng lớp, lọc môn và giảng viên, hiển thị lịch và chi tiết buổi học. |
