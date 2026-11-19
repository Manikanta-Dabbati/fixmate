package in.fixmate.api.operations;

import java.awt.image.BufferedImage;
import java.io.*;
import java.util.*;
import javax.imageio.*;
import javax.imageio.stream.ImageInputStream;
import org.springframework.context.annotation.Profile;
import org.springframework.http.*;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.security.oauth2.core.oidc.user.OidcUser;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.server.ResponseStatusException;

@RestController @Profile("production") @RequestMapping("/api/v1/work/bookings/{id}/photo")
class BookingPhotos {
    private final JdbcTemplate db; private final Members members;
    BookingPhotos(JdbcTemplate db,Members members){this.db=db;this.members=members;}

    @PostMapping(consumes=MediaType.MULTIPART_FORM_DATA_VALUE)
    public void upload(@AuthenticationPrincipal OidcUser auth,@PathVariable UUID id,@RequestParam MultipartFile file) throws IOException {
        long customer=members.current(auth).id();
        if(!Boolean.TRUE.equals(db.queryForObject("SELECT EXISTS(SELECT 1 FROM booking WHERE id=? AND customer=?)",Boolean.class,id,customer)))
            throw new ResponseStatusException(HttpStatus.NOT_FOUND);
        if(file.isEmpty()||file.getSize()>2097152)throw new ResponseStatusException(HttpStatus.PAYLOAD_TOO_LARGE);
        try(var input=ImageIO.createImageInputStream(file.getInputStream())){
            byte[] bytes=clean(input);
            db.update("""
                INSERT INTO booking_photo(booking,content_type,bytes) VALUES(?,'image/png',?)
                ON CONFLICT(booking) DO UPDATE SET content_type=excluded.content_type,bytes=excluded.bytes
                """,id,bytes);
        }
    }

    private static byte[] clean(ImageInputStream input) throws IOException {
        var readers=ImageIO.getImageReaders(input);
        if(!readers.hasNext())throw new ResponseStatusException(HttpStatus.UNSUPPORTED_MEDIA_TYPE);
        var reader=readers.next();
        try{
            reader.setInput(input,true,true);
            String format=reader.getFormatName().toLowerCase(Locale.ROOT);
            if(!Set.of("jpeg","png").contains(format))throw new ResponseStatusException(HttpStatus.UNSUPPORTED_MEDIA_TYPE);
            int width=reader.getWidth(0),height=reader.getHeight(0);
            if((long)width*height>8000000)throw new ResponseStatusException(HttpStatus.PAYLOAD_TOO_LARGE);
            var params=reader.getDefaultReadParam();
            int sample=Math.max(1,(int)Math.ceil(Math.max(width,height)/960.0));
            params.setSourceSubsampling(sample,sample,0,0);
            BufferedImage image=reader.read(0,params);
            var output=new ByteArrayOutputStream();
            ImageIO.write(image,"PNG",output);
            if(output.size()>2097152)throw new ResponseStatusException(HttpStatus.PAYLOAD_TOO_LARGE);
            return output.toByteArray();
        }catch(javax.imageio.IIOException malformed){
            throw new ResponseStatusException(HttpStatus.BAD_REQUEST);
        }finally{reader.dispose();}
    }

    @GetMapping
    public ResponseEntity<byte[]> get(@AuthenticationPrincipal OidcUser auth,@PathVariable UUID id){
        var u=members.current(auth);
        var rows=db.query("""
            SELECT p.bytes FROM booking_photo p JOIN booking b ON b.id=p.booking
            JOIN member viewer ON viewer.id=?
            WHERE b.id=? AND (
                b.customer=viewer.id OR viewer.role='ADMIN'
                OR (viewer.role='TECHNICIAN' AND b.technician=viewer.id)
            )
            """,(rs,n)->rs.getBytes(1),u.id(),id);
        if(rows.isEmpty())throw new ResponseStatusException(HttpStatus.NOT_FOUND);
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).contentType(MediaType.IMAGE_PNG).body(rows.get(0));
    }
}
