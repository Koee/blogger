const express = require('express');
const mysql = require('mysql2');
const cors = require('cors');
const bodyParser = require('body-parser');

const multer = require('multer');  // Thêm multer
const path = require('path');  // Thêm path
const fs = require('fs');  // Để kiểm tra folder

const app = express();
app.use(cors());
app.use(bodyParser.json());

app.use('/uploads', express.static('uploads'));  // Serve ảnh từ folder uploads

// Tạo folder uploads nếu chưa có
if (!fs.existsSync('uploads')) {
    fs.mkdirSync('uploads');
}


// Kết nối MySQL
const db = mysql.createConnection({
    host: 'localhost',
    user: 'root',
    password: '',  // Thay bằng pass của bạn
    database: 'travel_db'
});

db.connect(err => {
    if (err) throw err;
    console.log('MySQL Connected!');
});

// Multer config: Upload ảnh (chỉ JPG/PNG, max 5MB)
const storage = multer.diskStorage({
    destination: (req, file, cb) => {
        cb(null, 'uploads/');
    },
    filename: (req, file, cb) => {
        cb(null, Date.now() + '-' + file.originalname);  // Tên file unique
    }
});
const upload = multer({
    storage: storage,
    limits: { fileSize: 5 * 1024 * 1024 },  // 5MB
    fileFilter: (req, file, cb) => {
        if (file.mimetype == 'image/png' || file.mimetype == 'image/jpg' || file.mimetype == 'image/jpeg') {
            cb(null, true);
        } else {
            cb(null, false);
            return cb(new Error('Chỉ chấp nhận ảnh JPG/PNG!'));
        }
    }
});

// API: Lấy danh sách tour
app.get('/api/tours', (req, res) => {
    db.query('SELECT * FROM tours', (err, results) => {
        if (err) throw err;
        res.json(results);
    });
});

// API MỚI: Thêm tour với ảnh (POST /api/tours/add)
app.post('/api/tours/add', upload.single('image'), (req, res) => {
    const { name, type, price, description } = req.body;  // Địa điểm = name
    let imagePath = null;
    if (req.file) {
        imagePath = req.file.path.replace(/\\/g, '/');  // Đường dẫn lưu DB: uploads/filename.jpg
    }

    db.query(
        'INSERT INTO tours (name, type, price, description, image) VALUES (?, ?, ?, ?, ?)',
        [name, type, price, description, imagePath],
        (err, result) => {
            if (err) {
                return res.status(500).json({ error: err.message });
            }
            res.json({ message: 'Thêm tour thành công!', id: result.insertId });
        }
    );
});

// API MỚI: Xóa tour (với ảnh)
app.delete('/api/tours/:id', (req, res) => {
    const id = req.params.id;
    db.query('SELECT image FROM tours WHERE id = ?', [id], (err, results) => {
        if (err) throw err;
        if (results[0] && results[0].image) {
            fs.unlink(results[0].image, (err) => { if (err) console.log(err); });  // Xóa file ảnh
        }
        db.query('DELETE FROM tours WHERE id = ?', [id], (err) => {
            if (err) throw err;
            res.json({ message: 'Xóa tour thành công!' });
        });
    });
});

// API MỚI: Cập nhật tour (tương tự POST, nhưng dùng PUT sau)
app.put('/api/tours/:id', upload.single('image'), (req, res) => {
    const id = req.params.id;
    const { name, type, price, description } = req.body;
    let imagePath = req.body.existingImage;  // Giữ ảnh cũ nếu không upload mới
    if (req.file) {
        // Xóa ảnh cũ nếu có
        db.query('SELECT image FROM tours WHERE id = ?', [id], (err, results) => {
            if (results[0] && results[0].image) {
                fs.unlink(results[0].image, (err) => { if (err) console.log(err); });
            }
        });
        imagePath = req.file.path.replace(/\\/g, '/');
    }

    db.query(
        'UPDATE tours SET name = ?, type = ?, price = ?, description = ?, image = ? WHERE id = ?',
        [name, type, price, description, imagePath, id],
        (err) => {
            if (err) {
                return res.status(500).json({ error: err.message });
            }
            res.json({ message: 'Cập nhật tour thành công!' });
        }
    );
});

// API: Lấy chi tiết tour theo ID
app.get('/api/tours/:id', (req, res) => {
    db.query('SELECT * FROM tours WHERE id = ?', [req.params.id], (err, results) => {
        if (err) throw err;
        res.json(results[0]);
    });
});

// API: Gửi liên hệ
app.post('/api/contact', (req, res) => {
    const { name, email, message } = req.body;
    db.query('INSERT INTO contacts (name, email, message) VALUES (?, ?, ?)', [name, email, message], (err) => {
        if (err) throw err;
        res.json({ message: 'Gửi liên hệ thành công!' });
    });
});

// API: Gửi đánh giá
app.post('/api/review', (req, res) => {
    const { name, rating, comment } = req.body;
    db.query('INSERT INTO reviews (name, rating, comment) VALUES (?, ?, ?)', [name, rating, comment], (err) => {
        if (err) throw err;
        res.json({ message: 'Đánh giá thành công!' });
    });
});

// API: Đặt tour
app.post('/api/booking', (req, res) => {
    const { tour_id, customer_name, email, phone, date } = req.body;
    db.query('INSERT INTO bookings (tour_id, customer_name, email, phone, date) VALUES (?, ?, ?, ?, ?)',
        [tour_id, customer_name, email, phone, date], (err) => {
            if (err) throw err;
            res.json({ message: 'Đặt tour thành công!' });
        });
});

app.listen(5000, () => {
    console.log('Server chạy tại http://localhost:5000');
});
